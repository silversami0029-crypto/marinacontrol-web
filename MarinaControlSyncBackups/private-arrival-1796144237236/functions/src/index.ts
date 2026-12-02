import {bookingPushRecipients} from "./bookingPushRecipients";
import {reconcileAuthenticatedMemberships} from "./canonicalMemberships";
import {requireTenantRole, requireTenantRoleInTransaction} from "./tenantAccess";
import {requireAvailableMarina, marinaAvailable} from "./marinaAvailability";
/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {setGlobalOptions} from "firebase-functions";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import {
    DocumentData,
    DocumentReference,
    Timestamp
} from "firebase-admin/firestore";
import {
    onDocumentCreated,
    onDocumentUpdated
} from "firebase-functions/v2/firestore";
import {defineSecret} from "firebase-functions/params";
import {randomBytes} from "node:crypto";
import {dateRange, editableRequest, matchingProposal} from "./bookingDateCore";
import {parseShorePowerRequirements} from "./shorePowerCore";

// Initialize Firebase Admin
admin.initializeApp();
const db = admin.firestore();

const whatsappAccessToken = defineSecret("WHATSAPP_ACCESS_TOKEN");
const whatsappPhoneNumberId = defineSecret("WHATSAPP_PHONE_NUMBER_ID");

const WHATSAPP_GRAPH_API_VERSION = "v23.0";
const BERTH_ENQUIRY_TEMPLATE_NAME = "berth_enquiry_confirmation";
const BERTH_APPROVED_TEMPLATE_NAME = "berth_booking_approved";
const BERTH_DECLINED_TEMPLATE_NAME = "berth_booking_declined";

// Set global options
setGlobalOptions({ maxInstances: 10 });

async function requireMarinaAdmin(uid: string, _email: string | undefined, _emailVerified: boolean, clientId: number): Promise<void> {
    await requireAvailableMarina(clientId);
    await requireTenantRole(uid, clientId, ["admin"]);
}

function createInviteCode(): string {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = randomBytes(12);
    return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
}

function requiredText(value: unknown, field: string, maxLength: number): string {
    if (typeof value !== "string") {
        throw new HttpsError("invalid-argument", `${field} is required.`);
    }

    const text = value.trim();
    if (text.length === 0 || text.length > maxLength) {
        throw new HttpsError("invalid-argument", `Invalid ${field.toLowerCase()}.`);
    }
    return text;
}

function optionalText(value: unknown, maxLength: number): string {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string" || value.trim().length > maxLength) {
        throw new HttpsError("invalid-argument", "Invalid marina details.");
    }
    return value.trim();
}

function createSlug(name: string): string {
    return name.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

const assignableRoles = new Set(["admin", "manager", "staff", "inspector", "viewer", "dockmaster"]);

const operationalCollections = [
    "berth_booking_requests", "berth_bookings", "berth_history", "berths",
    "boats", "checklists", "crew", "customers", "documents",
    "emergency_contacts", "equipment", "inspections", "inventory",
    "invoices", "maintenance", "safety_items", "shift_handovers",
    "utility_readings"
];

function requireAssignableRole(value: unknown): string {
    if (typeof value !== "string" || !assignableRoles.has(value)) {
        throw new HttpsError("invalid-argument", "Invalid marina role.");
    }
    return value;
}

async function resolveUserById(userId: number) {
    const users = await db.collection("users")
        .where("userId", "==", userId)
        .limit(2)
        .get();
    if (users.size !== 1) {
        throw new HttpsError("not-found", "Marina user not found.");
    }
    return users.docs[0];
}

async function findClientByInviteCode(
    inviteCode: string
): Promise<FirebaseFirestore.DocumentSnapshot> {
    const privateInvites = await db.collection("marina_invites")
        .where("inviteCode", "==", inviteCode)
        .limit(2)
        .get();

    if (privateInvites.size > 1) {
        logger.error("Duplicate private marina invite code");
        throw new HttpsError("failed-precondition", "Invite code is not unique.");
    }

    if (privateInvites.size === 1) {
        const clientId = Number(privateInvites.docs[0].data().clientId);
        if (!Number.isSafeInteger(clientId) || clientId <= 0) {
            throw new HttpsError("failed-precondition", "Invalid marina invite.");
        }

        const client = await db.collection("clients").doc(String(clientId)).get();
        if (!client.exists) {
            throw new HttpsError("not-found", "Marina not found.");
        }

        return client;
    }

    const legacyClients = await db.collection("clients")
        .where("inviteCode", "==", inviteCode)
        .limit(2)
        .get();

    if (legacyClients.empty) {
        throw new HttpsError("not-found", "Invite code not found.");
    }

    if (legacyClients.size !== 1) {
        logger.error("Duplicate legacy marina invite code");
        throw new HttpsError("failed-precondition", "Invite code is not unique.");
    }

    const client = legacyClients.docs[0];
    const clientId = Number(client.data().id ?? client.id);
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("failed-precondition", "Invalid marina invite.");
    }

    const batch = db.batch();
    batch.set(db.collection("marina_invites").doc(String(clientId)), {
        clientId,
        organizationId: Number(client.data().organizationId ?? 0),
        inviteCode,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    batch.update(client.ref, {
        inviteCode: admin.firestore.FieldValue.delete(),
        inviteCodeUpdatedAt: admin.firestore.FieldValue.delete()
    });
    await batch.commit();

    return client;
}

export const bootstrapSession = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Sign in is required.");
    }

    const provider = request.auth.token.firebase?.sign_in_provider;
    const tokenEmail = request.auth.token.email;
    const emailVerified = request.auth.token.email_verified === true;
    if (provider === "anonymous" || typeof tokenEmail !== "string" || !emailVerified) {
        throw new HttpsError(
            "failed-precondition",
            "A verified email/password identity is required."
        );
    }

    const uid = request.auth.uid;
    const email = tokenEmail.trim().toLowerCase();
    let users = await db.collection("users")
        .where("firebaseUid", "==", uid)
        .limit(2)
        .get();

    if (users.empty) {
        users = await db.collection("users")
            .where("email", "==", email)
            .limit(2)
            .get();
    }

    if (users.size !== 1) {
        throw new HttpsError(
            "permission-denied",
            "A unique MarinaControl user could not be resolved."
        );
    }

    const userDocument = users.docs[0];
    const user = userDocument.data();
    if (Number(user.isActive ?? 1) !== 1) {
        throw new HttpsError("permission-denied", "This account is inactive.");
    }
    if (typeof user.firebaseUid === "string" && user.firebaseUid !== uid) {
        throw new HttpsError("permission-denied", "This account is already linked.");
    }
    const userId = Number(user.userId);
    const clientId = Number(user.clientId);
    const role = typeof user.role === "string" ? user.role : "staff";
    if (!assignableRoles.has(role)) {
        throw new HttpsError("failed-precondition", "Invalid user role.");
    }

    if (!Number.isSafeInteger(userId) || userId <= 0 ||
        !Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("failed-precondition", "Invalid user profile.");
    }

    const identityReference = db.collection("firebase_identities").doc(uid);
    await db.runTransaction(async transaction => {
    const freshUser = await transaction.get(userDocument.ref);
    if (Number(freshUser.data()?.isActive ?? 1) !== 1 ||
        Number(freshUser.data()?.clientId) !== clientId || freshUser.data()?.role !== role) {
        throw new HttpsError("permission-denied", "User access changed; sign in again.");
    }
    const existingIdentity = await transaction.get(identityReference);
    if (existingIdentity.exists && Number(existingIdentity.data()?.isActive ?? 0) !== 1) {
        throw new HttpsError("permission-denied", "This account is inactive.");
    }
    const baseMemberships = [
        await transaction.get(db.collection("user_marina_memberships").doc(`${uid}_${clientId}`)),
        await transaction.get(db.collection("user_marina_memberships").doc(`${userId}_${clientId}`))
    ];
    if (baseMemberships.some((snapshot, index) => {
        const data = snapshot.data();
        return data && data.clientId === clientId &&
            (index === 0 ? data.firebaseUid === uid : data.userId === userId) &&
            data.isActive !== 1;
    })) {
        throw new HttpsError("permission-denied", "Marina access has been removed.");
    }
    transaction.set(userDocument.ref, {
        firebaseUid: uid,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, {merge: true});
    transaction.set(identityReference, {
        userId,
        firebaseUid: uid,
        baseClientId: clientId,
        baseRole: role,
        isActive: 1,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, {merge: true});
    });

    const memberships = await reconcileAuthenticatedMemberships(uid);

    const authUser = await admin.auth().getUser(uid);
    await admin.auth().setCustomUserClaims(uid, {
        ...(authUser.customClaims ?? {}),
        userId,
        clientId,
        role
    });

    return {
        user: {
            userId,
            clientId,
            name: typeof user.name === "string" ? user.name : "",
            email,
            role
        },
        memberships
    };
});

export const getMarinaInvite = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Sign in is required.");
    }

    const clientId = Number(request.data?.clientId);
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina.");
    }

    await requireMarinaAdmin(
        request.auth.uid,
        typeof request.auth.token.email === "string" ?
            request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        clientId
    );

    const reference = db.collection("clients").doc(String(clientId));
    const inviteReference = db.collection("marina_invites").doc(String(clientId));
    const [snapshot, inviteSnapshot] = await Promise.all([
        reference.get(),
        inviteReference.get()
    ]);
    if (!snapshot.exists || Number(snapshot.data()?.isActive ?? 0) !== 1) {
        throw new HttpsError("not-found", "Marina not found.");
    }

    let inviteCode = inviteSnapshot.data()?.inviteCode;
    if (typeof inviteCode !== "string" || inviteCode.trim().length < 6) {
        const legacyCode = snapshot.data()?.inviteCode;
        inviteCode = typeof legacyCode === "string" && legacyCode.trim().length >= 6 ?
            legacyCode.trim().toUpperCase() : createInviteCode();
    }

    const batch = db.batch();
    batch.set(inviteReference, {
        clientId,
        organizationId: Number(snapshot.data()?.organizationId ?? 0),
        inviteCode,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, {merge: true});
    batch.update(reference, {
        inviteCode: admin.firestore.FieldValue.delete(),
        inviteCodeUpdatedAt: admin.firestore.FieldValue.delete()
    });
    await batch.commit();

    return {inviteCode};
});

export const rotateMarinaInvite = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Sign in is required.");
    }

    const clientId = Number(request.data?.clientId);
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina.");
    }

    await requireMarinaAdmin(
        request.auth.uid,
        typeof request.auth.token.email === "string" ?
            request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        clientId
    );

    const clientReference = db.collection("clients").doc(String(clientId));
    const client = await clientReference.get();
    if (!client.exists || Number(client.data()?.isActive ?? 0) !== 1) {
        throw new HttpsError("not-found", "Marina not found.");
    }

    const inviteCode = createInviteCode();
    const batch = db.batch();
    batch.set(db.collection("marina_invites").doc(String(clientId)), {
        clientId,
        organizationId: Number(client.data()?.organizationId ?? 0),
        inviteCode,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    batch.update(clientReference, {
        inviteCode: admin.firestore.FieldValue.delete(),
        inviteCodeUpdatedAt: admin.firestore.FieldValue.delete()
    });
    await batch.commit();

    logger.info("Marina invite rotated", {uid: request.auth.uid, clientId});
    return {inviteCode};
});

export const createMarina = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Sign in is required.");
    }

    const sourceClientId = Number(request.data?.sourceClientId);
    if (!Number.isSafeInteger(sourceClientId) || sourceClientId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid source marina.");
    }

    await requireMarinaAdmin(
        request.auth.uid,
        typeof request.auth.token.email === "string" ?
            request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        sourceClientId
    );

    const name = requiredText(request.data?.name, "Marina name", 120);
    const countryCode = requiredText(request.data?.countryCode, "Country code", 2)
        .toUpperCase();
    if (!/^[A-Z]{2}$/.test(countryCode)) {
        throw new HttpsError("invalid-argument", "Use a two-letter country code.");
    }

    const email = optionalText(request.data?.email, 254).toLowerCase();
    const phone = optionalText(request.data?.phone, 50);
    const sourceReference = db.collection("clients").doc(String(sourceClientId));
    const source = await sourceReference.get();
    const sourceData = source.data();
    if (!source.exists || Number(sourceData?.isActive ?? 0) !== 1) {
        throw new HttpsError("not-found", "Source marina not found.");
    }

    const organizationId = Number(sourceData?.organizationId);
    if (!Number.isSafeInteger(organizationId) || organizationId <= 0) {
        throw new HttpsError("failed-precondition", "Invalid marina organization.");
    }

    const identity = await db.collection("firebase_identities")
        .doc(request.auth.uid)
        .get();
    const userId = Number(identity.data()?.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new HttpsError("failed-precondition", "User identity is not ready.");
    }

    const highestClient = await db.collection("clients")
        .orderBy("id", "desc")
        .limit(1)
        .get();
    const observedMaximum = highestClient.empty ?
        0 : Number(highestClient.docs[0].data().id ?? highestClient.docs[0].id);
    const counterReference = db.collection("system_counters").doc("clients");
    const inviteCode = createInviteCode();
    const slug = createSlug(name);

    const result = await db.runTransaction(async (transaction) => {
        const actorIdentity = await transaction.get(db.collection("firebase_identities").doc(request.auth!.uid));
        if (actorIdentity.data()?.isActive !== 1) throw new HttpsError("permission-denied", "Your account access changed.");
        const counter = await transaction.get(counterReference);
        const previous = Number(counter.data()?.lastClientId ?? observedMaximum);
        const clientId = Math.max(
            Number.isSafeInteger(previous) ? previous : 0,
            Number.isSafeInteger(observedMaximum) ? observedMaximum : 0
        ) + 1;
        const clientReference = db.collection("clients").doc(String(clientId));
        const membershipReference = db.collection("user_marina_memberships")
            .doc(`${request.auth!.uid}_${clientId}`);

        transaction.set(counterReference, {
            lastClientId: clientId,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, {merge: true});
        transaction.create(clientReference, {
            id: clientId,
            organizationId,
            name,
            countryCode,
            slug,
            email,
            phone,
            logoUrl: "",
            logoPath: "",
            primaryColor: "#0A8EF7",
            secondaryColor: "#1C222A",
            subscriptionPlan: String(sourceData?.subscriptionPlan ?? ""),
            isActive: 1,
            isVip: false,
            dailyTrackingCalls: 0,
            lastTrackingDate: "",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        transaction.create(membershipReference, {
            firebaseUid: request.auth!.uid,
            userId,
            clientId,
            organizationId,
            role: "admin",
            isActive: 1,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        transaction.create(db.collection("marina_invites").doc(String(clientId)), {
            clientId,
            organizationId,
            inviteCode,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return {clientId};
    });

    logger.info("Marina created", {
        uid: request.auth.uid,
        sourceClientId,
        clientId: result.clientId,
        organizationId
    });

    return {
        marina: {
            id: result.clientId,
            organizationId,
            name,
            countryCode,
            slug,
            email,
            phone,
            logoUrl: "",
            logoPath: "",
            primaryColor: "#0A8EF7",
            secondaryColor: "#1C222A",
            subscriptionPlan: String(sourceData?.subscriptionPlan ?? ""),
            isActive: 1,
            isVip: false,
            dailyTrackingCalls: 0,
            lastTrackingDate: ""
        },
        membership: {
            userId,
            clientId: result.clientId,
            organizationId,
            role: "admin",
            isActive: 1
        }
    };
});

export const listMarinaUsers = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
    const clientId = Number(request.data?.clientId);
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina.");
    }
    await requireMarinaAdmin(request.auth.uid,
        typeof request.auth.token.email === "string" ? request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        clientId);

    const memberships = await db.collection("user_marina_memberships")
        .where("clientId", "==", clientId).get();
    const users = new Map<number, Record<string, unknown>>();
    for (const membershipDocument of memberships.docs) {
        const membership = membershipDocument.data();
        if (Number(membership.isActive) !== 1) continue;
        let userId = Number(membership.userId);
        const membershipUid = typeof membership.firebaseUid === "string" ?
            membership.firebaseUid : undefined;
        if ((!Number.isSafeInteger(userId) || userId <= 0) && membershipUid) {
            const identity = await db.collection("firebase_identities")
                .doc(membershipUid).get();
            userId = Number(identity.data()?.userId);
        }
        if (!Number.isSafeInteger(userId) || userId <= 0 || users.has(userId)) continue;
        try {
            const userDocument = await resolveUserById(userId);
            const user = userDocument.data();
            users.set(userId, {
                userId,
                name: String(user.name ?? ""),
                email: String(user.email ?? ""),
                role: String(membership.role ?? user.role ?? "staff"),
                clientId
            });
        } catch (error) {
            logger.warn("Skipping unresolved marina membership", {
                clientId, membershipId: membershipDocument.id
            });
        }
    }
    return {users: Array.from(users.values())};
});

export const createMarinaUser = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
    const clientId = Number(request.data?.clientId);
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina.");
    }
    await requireMarinaAdmin(request.auth.uid,
        typeof request.auth.token.email === "string" ? request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        clientId);

    const name = requiredText(request.data?.name, "Name", 100);
    const email = requiredText(request.data?.email, "Email", 254).toLowerCase();
    // Preserve passphrase spaces; never trim credentials.
    const password = request.data?.password;
    if (typeof password !== "string" || password.length < 15 || password.length > 128) {
        throw new HttpsError("invalid-argument", "Password must contain 15 to 128 characters.");
    }
    const role = requireAssignableRole(request.data?.role);
    if (!/^\S+@\S+\.\S+$/.test(email)) {
        throw new HttpsError("invalid-argument", "Valid email and password are required.");
    }

    const client = await db.collection("clients").doc(String(clientId)).get();
    const organizationId = Number(client.data()?.organizationId);
    if (!client.exists || Number(client.data()?.isActive) !== 1 ||
        !Number.isSafeInteger(organizationId) || organizationId <= 0) {
        throw new HttpsError("not-found", "Marina not found.");
    }

    let authUser: admin.auth.UserRecord;
    try {
        authUser = await admin.auth().createUser({email, password, displayName: name});
    } catch (error: any) {
        if (error?.code === "auth/email-already-exists") {
            throw new HttpsError("already-exists", "That email already has an account.");
        }
        throw error;
    }

    try {
        const highestUser = await db.collection("users")
            .orderBy("userId", "desc").limit(1).get();
        const observedMaximum = highestUser.empty ? 0 :
            Number(highestUser.docs[0].data().userId ?? 0);
        const counterReference = db.collection("system_counters").doc("users");
        const userId = await db.runTransaction(async (transaction) => {
            const actorIdentity = await transaction.get(db.collection("firebase_identities").doc(request.auth!.uid));
            if (actorIdentity.data()?.isActive !== 1) throw new HttpsError("permission-denied", "Your account access changed.");
            const counter = await transaction.get(counterReference);
            const previous = Number(counter.data()?.lastUserId ?? observedMaximum);
            const nextUserId = Math.max(
                Number.isSafeInteger(previous) ? previous : 0,
                Number.isSafeInteger(observedMaximum) ? observedMaximum : 0
            ) + 1;
            transaction.set(counterReference, {
                lastUserId: nextUserId,
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
            transaction.create(db.collection("users").doc(authUser.uid), {
                userId: nextUserId,
                firebaseUid: authUser.uid,
                name, email, role, clientId, isActive: 1,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            transaction.create(db.collection("firebase_identities").doc(authUser.uid), {
                userId: nextUserId,
                firebaseUid: authUser.uid,
                baseClientId: clientId,
                baseRole: role,
                isActive: 1,
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            transaction.create(db.collection("user_marina_memberships")
                .doc(`${authUser.uid}_${clientId}`), {
                userId: nextUserId,
                firebaseUid: authUser.uid,
                clientId, organizationId, role, isActive: 1,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
            return nextUserId;
        });
        return {user: {userId, name, email, role, clientId}};
    } catch (error) {
        await admin.auth().deleteUser(authUser.uid).catch(() => undefined);
        throw error;
    }
});

export const updateMarinaUserRole = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
    const clientId = Number(request.data?.clientId);
    const userId = Number(request.data?.userId);
    const role = requireAssignableRole(request.data?.role);
    if (!Number.isSafeInteger(clientId) || clientId <= 0 ||
        !Number.isSafeInteger(userId) || userId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina user.");
    }
    await requireMarinaAdmin(request.auth.uid,
        typeof request.auth.token.email === "string" ? request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        clientId);
    const actor = await db.collection("firebase_identities").doc(request.auth.uid).get();
    if (Number(actor.data()?.userId) === userId) {
        throw new HttpsError("failed-precondition", "You cannot change your own role.");
    }

    const userDocument = await resolveUserById(userId);
    const user = userDocument.data();
    const uid = typeof user.firebaseUid === "string" ? user.firebaseUid : userDocument.id;
    await reconcileAuthenticatedMemberships(uid);
    const [legacyMembership, uidMembership] = await Promise.all([
        db.collection("user_marina_memberships").doc(`${userId}_${clientId}`).get(),
        db.collection("user_marina_memberships").doc(`${uid}_${clientId}`).get()
    ]);
    const matches = [legacyMembership, uidMembership].filter((document) =>
        document.exists && Number(document.data()?.clientId) === clientId);
    if (matches.length === 0) throw new HttpsError("not-found", "Membership not found.");

    await db.runTransaction(async batch => {
    await requireTenantRoleInTransaction(batch, request.auth!.uid, clientId, ["admin"]);
    const freshActor = await batch.get(db.collection("firebase_identities").doc(request.auth!.uid));
    const freshTarget = await batch.get(db.collection("firebase_identities").doc(uid));
    if (freshActor.data()?.isActive !== 1 || freshTarget.data()?.lifecycle === "DELETING" || freshTarget.data()?.lifecycle === "DELETED") {
        throw new HttpsError("failed-precondition", "Account deletion or access changes are in progress. Refresh this screen.");
    }
    const freshMemberships = await Promise.all(matches.map(document => batch.get(document.ref)));
    for (const member of freshMemberships) {
        const row = member.data();
        if (!row || row.clientId !== clientId || row.userId !== userId || row.isActive !== 1 ||
            (row.firebaseUid != null && row.firebaseUid !== uid)) {
            throw new HttpsError("failed-precondition", "Membership changed; refresh before changing its role.");
        }
    }
    matches.forEach((document) => batch.set(document.ref, {role}, {merge: true}));
    if (Number(user.clientId) === clientId) {
        batch.set(userDocument.ref, {role, updatedAt: admin.firestore.FieldValue.serverTimestamp()},
            {merge: true});
        batch.set(db.collection("firebase_identities").doc(uid), {baseRole: role}, {merge: true});
    }
    });
    const [updatedIdentity, updatedMembership] = await Promise.all([
        db.collection("firebase_identities").doc(uid).get(),
        db.collection("user_marina_memberships").doc(`${uid}_${clientId}`).get()
    ]);
    logger.info("Marina user role updated", {
        actorUid: request.auth.uid,
        targetUserId: userId,
        clientId,
        requestedRole: role,
        identityRole: updatedIdentity.data()?.baseRole,
        membershipRole: updatedMembership.data()?.role
    });
    return {user: {userId, name: String(user.name ?? ""),
        email: String(user.email ?? ""), role, clientId}};
});

export const removeMarinaUser = onCall(async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
    const clientId = Number(request.data?.clientId);
    const userId = Number(request.data?.userId);
    if (!Number.isSafeInteger(clientId) || clientId <= 0 ||
        !Number.isSafeInteger(userId) || userId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina user.");
    }
    await requireMarinaAdmin(request.auth.uid,
        typeof request.auth.token.email === "string" ? request.auth.token.email : undefined,
        request.auth.token.email_verified === true,
        clientId);
    const actor = await db.collection("firebase_identities").doc(request.auth.uid).get();
    if (Number(actor.data()?.userId) === userId) {
        throw new HttpsError("failed-precondition", "You cannot remove your own access.");
    }

    const userDocument = await resolveUserById(userId);
    const user = userDocument.data();
    const uid = typeof user.firebaseUid === "string" ? user.firebaseUid : userDocument.id;
    const memberships = await db.collection("user_marina_memberships")
        .where("clientId", "==", clientId).get();
    const matches = memberships.docs.filter((document) => {
        const data = document.data();
        return Number(data.userId) === userId || data.firebaseUid === uid;
    });
    if (matches.length === 0) throw new HttpsError("not-found", "Membership not found.");

    const [numericMemberships, firebaseMemberships, targetIdentitySnapshot] = await Promise.all([
        db.collection("user_marina_memberships").where("userId", "==", userId).get(),
        db.collection("user_marina_memberships").where("firebaseUid", "==", uid).get(),
        db.collection("firebase_identities").doc(uid).get()
    ]);
    const otherMembership = [...numericMemberships.docs, ...firebaseMemberships.docs]
        .map(document => document.data()).find(data =>
            data.isActive === 1 && Number.isSafeInteger(data.clientId) && data.clientId > 0 &&
            data.clientId !== clientId && assignableRoles.has(data.role) &&
            (data.userId === userId || data.firebaseUid === uid));
    const hasOtherAccess = !!otherMembership;
    const targetIdentity = targetIdentitySnapshot.data();

    // Disable the Auth account before revoking its final membership. If Auth
    // rejects the operation, fail closed and leave Firestore access unchanged
    // so an administrator can safely retry.
    if (!hasOtherAccess) {
        try {
            await admin.auth().updateUser(uid, {disabled: true});
        } catch (error) {
            logger.error("Unable to disable removed marina user", {
                actorUid: request.auth.uid, targetUid: uid, userId, clientId, error
            });
            throw new HttpsError(
                "internal",
                "The account could not be disabled. No access was removed; retry."
            );
        }
    }

    await db.runTransaction(async batch => {
    await requireTenantRoleInTransaction(batch, request.auth!.uid, clientId, ["admin"]);
    const freshActor = await batch.get(db.collection("firebase_identities").doc(request.auth!.uid));
    const freshTarget = await batch.get(db.collection("firebase_identities").doc(uid));
    if (freshActor.data()?.isActive !== 1 || freshTarget.data()?.lifecycle === "DELETING" || freshTarget.data()?.lifecycle === "DELETED") {
        throw new HttpsError("failed-precondition", "Account deletion or access changes are in progress. Refresh this screen.");
    }
    const canonicalRef = db.collection("user_marina_memberships").doc(`${uid}_${clientId}`);
    const currentCanonical = await batch.get(canonicalRef);
    const currentMatches = await Promise.all(matches.map(document => batch.get(document.ref)));
    for (const member of [currentCanonical, ...currentMatches]) {
        const row = member.data();
        if (row && (row.clientId !== clientId || row.userId !== userId ||
            (row.firebaseUid != null && row.firebaseUid !== uid))) {
            throw new HttpsError("failed-precondition", "Membership identity conflict; administrator review required.");
        }
    }
    batch.set(canonicalRef, {firebaseUid: uid, userId, clientId,
        role: currentCanonical.data()?.role || matches[0].data().role,
        isActive: 0, removedAt: admin.firestore.FieldValue.serverTimestamp(),
        removedBy: request.auth!.uid}, {merge: true});
    matches.forEach((document) => batch.set(document.ref, {
        isActive: 0,
        removedAt: admin.firestore.FieldValue.serverTimestamp(),
        removedBy: request.auth!.uid
    }, {merge: true}));
    if (hasOtherAccess && otherMembership) {
        if (Number(user.clientId) === clientId) {
            batch.set(userDocument.ref, {
                clientId: otherMembership.clientId, role: otherMembership.role,
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
        }
        if (Number(targetIdentity?.baseClientId) === clientId) {
            batch.set(targetIdentitySnapshot.ref, {
                baseClientId: otherMembership.clientId, baseRole: otherMembership.role,
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
        }
    }
    if (!hasOtherAccess) {
        batch.set(userDocument.ref, {
            isActive: 0,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, {merge: true});
        batch.set(db.collection("firebase_identities").doc(uid), {
            isActive: 0,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, {merge: true});
    }
    });
    return {success: true, userId, clientId, accountDisabled: !hasOtherAccess};
});

export const auditTenantData = onCall({timeoutSeconds: 300}, async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in is required.");
    const auditIdentity = (await db.collection("firebase_identities").doc(request.auth.uid).get()).data();
    if (!auditIdentity || auditIdentity.firebaseUid !== request.auth.uid || auditIdentity.isActive !== 1) {
        throw new HttpsError("permission-denied", "Active identity required.");
    }
    if (request.auth.token.platformAdmin !== true) {
        throw new HttpsError("permission-denied", "Platform administrator required.");
    }
    const clientId = Number(request.data?.clientId);
    if (!Number.isSafeInteger(clientId) || clientId <= 0) {
        throw new HttpsError("invalid-argument", "Invalid marina.");
    }
    const summaries: Record<string, Record<string, number>> = {};
    const totals = {
        documents: 0,
        canonicalClientId: 0,
        legacyClientUnderscore: 0,
        legacyClientCapitalI: 0,
        missingTenantField: 0,
        timestampSyncedAt: 0,
        numericSyncedAt: 0
    };

    for (const collectionName of operationalCollections) {
        const snapshot = await db.collection(collectionName).get();
        const summary = {
            documents: snapshot.size,
            canonicalClientId: 0,
            legacyClientUnderscore: 0,
            legacyClientCapitalI: 0,
            missingTenantField: 0,
            timestampSyncedAt: 0,
            numericSyncedAt: 0
        };
        snapshot.docs.forEach((document) => {
            const data = document.data();
            const hasCanonical = typeof data.clientId === "number" &&
                Number.isSafeInteger(data.clientId);
            const hasUnderscore = typeof data.client_id === "number" &&
                Number.isSafeInteger(data.client_id);
            const hasCapitalI = typeof data.client_Id === "number" &&
                Number.isSafeInteger(data.client_Id);
            if (hasCanonical) summary.canonicalClientId++;
            if (hasUnderscore) summary.legacyClientUnderscore++;
            if (hasCapitalI) summary.legacyClientCapitalI++;
            if (!hasCanonical && !hasUnderscore && !hasCapitalI) {
                summary.missingTenantField++;
            }
            if (data.syncedAt instanceof admin.firestore.Timestamp) summary.timestampSyncedAt++;
            if (typeof data.syncedAt === "number") summary.numericSyncedAt++;
        });
        summaries[collectionName] = summary;
        Object.keys(totals).forEach((key) => {
            const typedKey = key as keyof typeof totals;
            totals[typedKey] += summary[typedKey];
        });
    }

    logger.info("Tenant readiness audit completed", {
        actorUid: request.auth.uid,
        clientId,
        totals,
        summaries
    });
    return {
        readOnly: true,
        auditedCollections: operationalCollections.length,
        totals,
        collections: summaries
    };
});

// ============================================
// MARINA MEMBERSHIP / INVITE REDEMPTION
// ============================================

export const redeemMarinaInvite = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "Sign in is required.");
    }

    const provider = request.auth.token.firebase?.sign_in_provider;
    const email = request.auth.token.email;
    const rawInviteCode = request.data?.inviteCode;
    const rawDisplayName = request.data?.displayName;

    if (provider === "anonymous" || typeof email !== "string" ||
        request.auth.token.email_verified !== true) {
        throw new HttpsError(
            "failed-precondition",
            "A verified email/password identity is required."
        );
    }

    if (typeof rawInviteCode !== "string" || typeof rawDisplayName !== "string") {
        throw new HttpsError(
            "invalid-argument",
            "Invite code and display name are required."
        );
    }

    const inviteCode = rawInviteCode.trim().toUpperCase();
    const displayName = rawDisplayName.trim();

    if (!/^[A-Z0-9]{6,32}$/.test(inviteCode)) {
        throw new HttpsError("invalid-argument", "Invalid invite code format.");
    }

    if (displayName.length < 2 || displayName.length > 100) {
        throw new HttpsError("invalid-argument", "Invalid display name.");
    }

    const clientDocument = await findClientByInviteCode(inviteCode);
    const client = clientDocument.data();
    if (!client) {
        throw new HttpsError("not-found", "Marina not found.");
    }
    const clientIdValue = client.id ?? Number(clientDocument.id);
    const clientId = Number(clientIdValue);
    const organizationId = Number(client.organizationId ?? 0);
    const isActive = Number(client.isActive ?? 0);

    if (!Number.isSafeInteger(clientId) || clientId <= 0 || isActive !== 1) {
        throw new HttpsError("failed-precondition", "Marina is not available.");
    }

    const uid = request.auth.uid;
    const userReference = db.collection("users").doc(uid);
    const identityReference = db.collection("firebase_identities").doc(uid);
    const counterReference = db.collection("system_counters").doc("users");
    const membershipReference = db
        .collection("user_marina_memberships")
        .doc(`${uid}_${clientId}`);

    const joinedRole = await db.runTransaction(async (transaction) => {
        const existingUser = await transaction.get(userReference);
        const existingMembership = await transaction.get(membershipReference);
        const counter = await transaction.get(counterReference);
        const existingIdentity = await transaction.get(identityReference);
        if ((existingIdentity.exists && (existingIdentity.data()?.isActive !== 1 ||
                existingIdentity.data()?.firebaseUid !== uid)) ||
            (existingUser.exists && Number(existingUser.data()?.isActive ?? 1) !== 1)) {
            throw new HttpsError("permission-denied", "This account is inactive.");
        }
        if (existingUser.data()?.firebaseUid && existingUser.data()?.firebaseUid !== uid) {
            throw new HttpsError("permission-denied", "This account is already linked.");
        }
        const previousUserId = Number(existingUser.data()?.userId ?? existingIdentity.data()?.userId ?? 0);
        const legacyMembership = Number.isSafeInteger(previousUserId) && previousUserId > 0
            ? await transaction.get(db.collection("user_marina_memberships").doc(`${previousUserId}_${clientId}`))
            : null;
        for (const membership of [existingMembership, legacyMembership]) {
            if (membership?.exists && membership.data()?.isActive !== 1) {
                throw new HttpsError("permission-denied", "Marina access was removed. Contact an administrator.");
            }
        }
        const existingRole = existingMembership.data()?.role ?? legacyMembership?.data()?.role;
        const role = assignableRoles.has(existingRole) ? existingRole : "staff";

        let compatibilityUserId = Number(existingUser.data()?.userId ?? existingIdentity.data()?.userId ?? 0);
        if (!Number.isSafeInteger(compatibilityUserId) || compatibilityUserId <= 0) {
            const previousValue = Number(counter.data()?.lastUserId ?? 999999999);
            compatibilityUserId = Math.max(previousValue, 999999999) + 1;
            transaction.set(counterReference, {
                lastUserId: compatibilityUserId,
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
        }

        if (!existingUser.exists) {
            transaction.set(userReference, {
                userId: compatibilityUserId,
                firebaseUid: uid,
                name: displayName,
                email: email.toLowerCase(),
                role: "staff",
                clientId,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });
        } else {
            transaction.set(userReference, {
                userId: compatibilityUserId,
                name: displayName,
                email: email.toLowerCase(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
        }

        if (!existingMembership.exists) {
            transaction.create(membershipReference, {
                firebaseUid: uid,
                userId: compatibilityUserId,
                clientId,
                organizationId,
                role,
                isActive: 1,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        }

        transaction.set(identityReference, {
            userId: compatibilityUserId,
            firebaseUid: uid,
            baseClientId: existingIdentity.data()?.baseClientId ?? clientId,
            baseRole: existingIdentity.data()?.baseRole ?? role,
            isActive: 1,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, {merge: true});
        return role;
    });

    logger.info("Marina invite redeemed", {uid, clientId});

    return {
        success: true,
        user: {
            userId: (await userReference.get()).data()?.userId,
            firebaseUid: uid,
            name: displayName,
            email: email.toLowerCase(),
            role: joinedRole
        },
        membership: {
            clientId,
            organizationId,
            role: joinedRole,
            isActive: 1
        },
        client: {
            id: clientId,
            organizationId,
            name: String(client.name ?? "MarinaControl"),
            countryCode: String(client.countryCode ?? ""),
            slug: String(client.slug ?? ""),
            logoUrl: String(client.logoUrl ?? ""),
            primaryColor: String(client.primaryColor ?? ""),
            secondaryColor: String(client.secondaryColor ?? ""),
            subscriptionPlan: String(client.subscriptionPlan ?? ""),
            isActive
        }
    };
});

function templateText(value: unknown, fallback: string): string {
    if (typeof value !== "string") {
        return fallback;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
}

function normaliseWhatsAppPhone(value: unknown): string | null {
    if (typeof value !== "string") {
        return null;
    }

    const digits = value.replace(/[^0-9]/g, "");
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

function formatBookingDate(value: unknown): string {
    let date: Date | null = null;

    if (value instanceof Timestamp) {
        date = value.toDate();
    } else if (value instanceof Date) {
        date = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
        const milliseconds = value < 100000000000 ? value * 1000 : value;
        date = new Date(milliseconds);
    } else if (typeof value === "string" && value.trim().length > 0) {
        date = new Date(value);
    }

    if (!date || Number.isNaN(date.getTime())) {
        return "date to be confirmed";
    }

    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC"
    }).format(date);
}


function parseBookingMessage(request: DocumentData): DocumentData {
    const text = typeof request.message === "string" ? request.message : "";
    const vessel = text.match(/berth for\s+(.+?)\s+from\s+\d/i)?.[1]?.trim();
    const dates = text.match(
        /from\s+(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?\s+to\s+(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?\b/i
    );
    const length = text.match(/(\d+(?:\.\d+)?)\s*m\s+long/i)?.[1];
    const beam = text.match(/(\d+(?:\.\d+)?)\s*m\s+beam/i)?.[1];
    const months: Record<string, number> = {
        jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
        apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
        aug: 7, august: 7, sep: 8, sept: 8, september: 8,
        oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11
    };
    const received = new Date(Number(request.receivedAt) || Date.now());
    const parsed: DocumentData = {};
    if (vessel) parsed.vesselName = vessel;
    if (length) parsed.vesselLength = Number(length);
    if (beam) parsed.vesselBeam = Number(beam);
    Object.assign(parsed, parseShorePowerRequirements(text));

    if (dates) {
        const arrivalMonth = months[dates[2].toLowerCase()];
        const departureMonth = months[dates[5].toLowerCase()];
        if (arrivalMonth != null && departureMonth != null) {
            const crossesYear = departureMonth < arrivalMonth;
            let arrivalYear: number;
            let departureYear: number;
            if (dates[3]) {
                arrivalYear = Number(dates[3]);
                departureYear = dates[6] ? Number(dates[6]) :
                    arrivalYear + (crossesYear ? 1 : 0);
            } else if (dates[6]) {
                departureYear = Number(dates[6]);
                arrivalYear = departureYear - (crossesYear ? 1 : 0);
            } else {
                arrivalYear = received.getUTCFullYear();
                if (arrivalMonth < received.getUTCMonth()) arrivalYear++;
                departureYear = arrivalYear + (crossesYear ? 1 : 0);
            }
            const arrivalDay = Number(dates[1]);
            const departureDay = Number(dates[4]);
            const arrival = new Date(Date.UTC(arrivalYear, arrivalMonth, arrivalDay, 12));
            const departure = new Date(Date.UTC(departureYear, departureMonth, departureDay, 12));
            const valid = arrival.getUTCFullYear() === arrivalYear &&
                arrival.getUTCMonth() === arrivalMonth && arrival.getUTCDate() === arrivalDay &&
                departure.getUTCFullYear() === departureYear &&
                departure.getUTCMonth() === departureMonth && departure.getUTCDate() === departureDay;
            if (valid && departure.getTime() > arrival.getTime()) {
                parsed.arrivalDate = arrival.getTime();
                parsed.departureDate = departure.getTime();
            }
        }
    }
    return parsed;
}

function hasStructuredBookingDetails(request: DocumentData): boolean {
    return typeof request.vesselName === "string" &&
        request.vesselName.trim().length > 0 &&
        request.arrivalDate != null &&
        request.departureDate != null;
}

async function waitForStructuredBookingDetails(
    requestRef: DocumentReference,
    initialRequest: DocumentData
): Promise<DocumentData> {
        const parsed = parseBookingMessage(initialRequest);
    let latestRequest = {...initialRequest, ...parsed};

    if (Object.keys(parsed).length > 0) {
        await requestRef.set(parsed, {merge: true});
    }

    if (hasStructuredBookingDetails(latestRequest)) {
        return latestRequest;
    }

    for (let attempt = 0; attempt < 6; attempt++) {
        const latestSnapshot = await requestRef.get();

        if (latestSnapshot.exists) {
            latestRequest = latestSnapshot.data() || latestRequest;
        }

        if (hasStructuredBookingDetails(latestRequest)) {
            return latestRequest;
        }

        if (attempt < 5) {
            await new Promise<void>(resolve => setTimeout(resolve, 1000));
        }
    }

    logger.warn("Booking request details were not ready after refresh", {
        requestId: requestRef.id
    });

    return latestRequest;
}

async function sendBookingRequestPushNotification(
    request: DocumentData,
    requestUuid: string,
    vesselName: string,
    senderPhone: string
): Promise<void> {
    const recipients = await bookingPushRecipients(Number(request.clientId));
    const groups = new Map<string,string[]>();
    for (const entry of recipients) { const tokens=groups.get(entry.uid)||[];tokens.push(entry.token);groups.set(entry.uid,tokens); }
    for (const [recipientUid,tokens] of groups) for(let offset=0;offset<tokens.length;offset+=500) {
        const response = await admin.messaging().sendEachForMulticast({
            tokens:tokens.slice(offset,offset+500),
            data:{title:"New Berth Booking Request",body:vesselName+" · "+senderPhone,requestUuid,type:"BERTH_BOOKING_REQUEST",recipientUid,clientId:String(request.clientId)},
            android:{priority:"high"}
        });
        logger.info("FCM booking notifications sent",{successCount:response.successCount,failureCount:response.failureCount,requestUuid});
    }
}
async function sendBookingDecision(
    recipientPhone: string,
    templateName: string,
    parameters: string[]
): Promise<string> {
    const phoneNumberId = whatsappPhoneNumberId.value().trim();
    const accessToken = whatsappAccessToken.value().trim();

    if (!phoneNumberId || !accessToken) {
        throw new Error("WhatsApp secrets are unavailable");
    }

    const response = await fetch(
        `https://graph.facebook.com/${WHATSAPP_GRAPH_API_VERSION}/${phoneNumberId}/messages`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: recipientPhone,
                type: "template",
                template: {
                    name: templateName,
                    language: {code: "en"},
                    components: [{
                        type: "body",
                        parameters: parameters.map(text => ({
                            type: "text",
                            text
                        }))
                    }]
                }
            })
        }
    );

    const result = await response.json() as {
        messages?: Array<{id?: string}>;
        error?: {message?: string};
    };

    if (!response.ok) {
        throw new Error(
            result.error?.message || "WhatsApp rejected the decision message"
        );
    }

    const messageId = result.messages?.[0]?.id;
    if (!messageId) throw new Error("WhatsApp returned no message ID");

    return messageId;
}

async function sendBerthEnquiryConfirmation(
    recipientPhone: string,
    senderName: string,
    vesselName: string,
    arrivalDate: string,
    departureDate: string
): Promise<string> {
    const phoneNumberId = whatsappPhoneNumberId.value().trim();
    const accessToken = whatsappAccessToken.value().trim();

    if (!phoneNumberId || !accessToken) {
        throw new Error("WhatsApp secrets are unavailable");
    }

    const response = await fetch(
        "https://graph.facebook.com/" +
            WHATSAPP_GRAPH_API_VERSION +
            "/" +
            phoneNumberId +
            "/messages",
        {
            method: "POST",
            headers: {
                Authorization: "Bearer " + accessToken,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: recipientPhone,
                type: "template",
                template: {
                    name: BERTH_ENQUIRY_TEMPLATE_NAME,
                    language: {code: "en"},
                    components: [
                        {
                            type: "body",
                            parameters: [
                                {type: "text", text: senderName},
                                {type: "text", text: vesselName},
                                {type: "text", text: arrivalDate},
                                {type: "text", text: departureDate}
                            ]
                        }
                    ]
                }
            })
        }
    );

    const responseText = await response.text();
    let result: Record<string, unknown> = {};

    try {
        result = JSON.parse(responseText) as Record<string, unknown>;
    } catch {
        result = {};
    }

    if (!response.ok) {
        const graphError = result.error as Record<string, unknown> | undefined;
        logger.error("WhatsApp template request failed", {
            httpStatus: response.status,
            errorType: graphError?.type,
            errorCode: graphError?.code,
            errorSubcode: graphError?.error_subcode
        });
        throw new Error("WhatsApp API rejected the template message");
    }

    const messages = result.messages as Array<Record<string, unknown>> | undefined;
    const messageId = messages?.[0]?.id;

    if (typeof messageId !== "string" || messageId.length === 0) {
        throw new Error("WhatsApp API returned no message ID");
    }

    return messageId;
}

export const notifyNewBerthBookingRequest = onDocumentCreated(
    {
        document: "berth_booking_requests/{requestId}",
        secrets: [whatsappAccessToken, whatsappPhoneNumberId]
    },
    async (event) => {
        const snapshot = event.data;

        if (!snapshot) {
            logger.error("Booking request snapshot missing");
            return;
        }

        if (!await marinaAvailable(Number(snapshot.data().clientId))) return;
        if (snapshot.data().isSimulation === true || snapshot.data().source === 'SIMULATION') return;

        const requestRef = snapshot.ref;
        const request = await waitForStructuredBookingDetails(
            requestRef,
            snapshot.data()
        );
        const requestUuid = String(
            request.requestUuid || event.params.requestId
        );
        const vesselName = templateText(
            request.vesselName,
            "your vessel"
        );
        const senderPhoneForPush = templateText(
            request.senderPhone,
            "Unknown sender"
        );

        logger.info("New berth booking request", {
            requestId: event.params.requestId,
            vesselName,
            clientId: request.clientId
        });

        try {
            await sendBookingRequestPushNotification(
                request,
                requestUuid,
                vesselName,
                senderPhoneForPush
            );
        } catch (error) {
            logger.error("FCM booking notification failed", {
                requestUuid,
                error: error instanceof Error ? error.message : String(error)
            });
        }

        if (String(request.source || "").toUpperCase() !== "WHATSAPP") {
            logger.info("WhatsApp confirmation skipped for non-WhatsApp request", {
                requestUuid,
                source: request.source || "UNKNOWN"
            });
            return;
        }

        const recipientPhone = normaliseWhatsAppPhone(request.senderPhone);

        if (!recipientPhone) {
            logger.warn("WhatsApp confirmation skipped: invalid sender phone", {
                requestUuid
            });
            await requestRef.set({
                whatsappConfirmationStatus: "SKIPPED_INVALID_PHONE",
                whatsappConfirmationUpdatedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
            return;
        }

        const claimed = await db.runTransaction(async transaction => {
            const currentSnapshot = await transaction.get(requestRef);
            const currentStatus = currentSnapshot.get(
                "whatsappConfirmationStatus"
            );

            if (currentStatus === "SENDING" || currentStatus === "SENT") {
                return false;
            }

            transaction.set(requestRef, {
                whatsappConfirmationStatus: "SENDING",
                whatsappConfirmationAttemptedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});

            return true;
        });

        if (!claimed) {
            logger.info("Duplicate WhatsApp confirmation prevented", {
                requestUuid
            });
            return;
        }

        try {
            const messageId = await sendBerthEnquiryConfirmation(
                recipientPhone,
                templateText(request.senderName, "there"),
                vesselName,
                formatBookingDate(request.arrivalDate),
                formatBookingDate(request.departureDate)
            );

            await requestRef.set({
                whatsappConfirmationStatus: "SENT",
                whatsappConfirmationMessageId: messageId,
                whatsappConfirmationSentAt:
                    admin.firestore.FieldValue.serverTimestamp(),
                whatsappConfirmationUpdatedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});

            logger.info("WhatsApp berth enquiry confirmation sent", {
                requestUuid,
                messageId
            });
        } catch (error) {
            const errorMessage = error instanceof Error
                ? error.message
                : String(error);

            await requestRef.set({
                whatsappConfirmationStatus: "FAILED",
                whatsappConfirmationError: errorMessage,
                whatsappConfirmationUpdatedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});

            logger.error("WhatsApp berth enquiry confirmation failed", {
                requestUuid,
                error: errorMessage
            });
        }
    }
);


export const notifyBerthBookingDecision = onDocumentUpdated(
    {
        document: "berth_booking_requests/{requestId}",
        secrets: [whatsappAccessToken, whatsappPhoneNumberId]
    },
    async event => {
        const before = event.data?.before.data();
        const after = event.data?.after.data();
        if (!before || !after) return;
        if (!await marinaAvailable(Number(after.clientId))) return;

       const previousStatus = String(before.status || "").toUpperCase();
const newStatus = String(after.status || "").toUpperCase();

const previousBookingUuid = String(
    before.approvedBookingUuid || ""
).trim();

const approvedBookingUuid = String(
    after.approvedBookingUuid || ""
).trim();

const bookingConfirmed =
    newStatus === "APPROVED" &&
    !previousBookingUuid &&
    approvedBookingUuid.length > 0;

const bookingDeclined =
    previousStatus !== "DECLINED" &&
    newStatus === "DECLINED";

if (
    (!bookingConfirmed && !bookingDeclined) ||
    String(after.source || "").toUpperCase() !== "WHATSAPP"
) return;

const decisionType = bookingConfirmed ? "CONFIRMED" : "DECLINED";

        const requestRef = event.data!.after.ref;
        const recipientPhone = normaliseWhatsAppPhone(after.senderPhone);

        if (!recipientPhone) {
            await requestRef.set({
                whatsappDecisionStatus: "SKIPPED_INVALID_PHONE",
               whatsappDecisionForStatus: decisionType,
                whatsappDecisionUpdatedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
            return;
        }

        const claimed = await db.runTransaction(async transaction => {
            const current = await transaction.get(requestRef);
            const sentFor = current.get("whatsappDecisionForStatus");
            const sendStatus = current.get("whatsappDecisionStatus");

            if (
                sentFor === decisionType &&
                (sendStatus === "SENDING" || sendStatus === "SENT")
            ) return false;

            transaction.set(requestRef, {
                whatsappDecisionStatus: "SENDING",
                whatsappDecisionForStatus: decisionType,
                whatsappDecisionAttemptedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});

            return true;
        });

        if (!claimed) return;

        const vessel = templateText(after.vesselName, "your vessel");
        const arrival = formatBookingDate(after.arrivalDate);
        const departure = formatBookingDate(after.departureDate);

        const berth = templateText(
            after.berthNumber || after.assignedBerthNumber,
            after.requestedBerthId != null
                ? String(after.requestedBerthId)
                : "to be confirmed"
        );

     const templateName = bookingConfirmed
    ? BERTH_APPROVED_TEMPLATE_NAME
    : BERTH_DECLINED_TEMPLATE_NAME;

const parameters = bookingConfirmed
    ? [vessel, arrival, departure, berth]
    : [vessel, arrival, departure];

        try {
            const messageId = await sendBookingDecision(
                recipientPhone,
                templateName,
                parameters
            );

            await requestRef.set({
                whatsappDecisionStatus: "SENT",
                whatsappDecisionForStatus: decisionType,
                whatsappDecisionMessageId: messageId,
                whatsappDecisionSentAt:
                    admin.firestore.FieldValue.serverTimestamp(),
                whatsappDecisionUpdatedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});
        } catch (error) {
            await requestRef.set({
                whatsappDecisionStatus: "FAILED",
                whatsappDecisionForStatus: decisionType,
                whatsappDecisionError:
                    error instanceof Error ? error.message : String(error),
                whatsappDecisionUpdatedAt:
                    admin.firestore.FieldValue.serverTimestamp()
            }, {merge: true});

            logger.error("WhatsApp booking decision failed", {
                requestId: event.params.requestId,
                decision: decisionType,
                error
            });
        }
    }
);

// Isolated invoice payment foundation; existing exports remain unchanged.
export {getInvoicePaymentFoundation, createInvoicePaymentTest,
    completeInvoicePaymentTest} from "./paymentFoundation";

// Isolated pedestal simulator. No live hardware control or live billing writes.
export {getPedestalFoundation, createPedestalTest,
    applyPedestalTestEvent} from "./pedestalFoundation";

// Date proposals use Firestore only; no Room schema changes.
async function requireBookingStaff(uid: string, clientId: number): Promise<void> {
    await requireAvailableMarina(clientId);
    await requireTenantRole(uid, clientId, ["admin", "manager", "staff", "inspector"]);
}

export const manageBookingDates = onCall({
    secrets: [whatsappAccessToken, whatsappPhoneNumberId]
}, async call => {
    if (!call.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const input = call.data || {};
    const clientId = input.clientId;
    const requestId = input.requestId;
    if (!Number.isSafeInteger(clientId) || clientId <= 0 || typeof requestId !== "string" ||
        !/^[A-Za-z0-9_-]{1,150}$/.test(requestId)) {
        throw new HttpsError("invalid-argument", "Valid marina and request required.");
    }
    await requireBookingStaff(call.auth.uid, clientId);
    const action = input.action;
    if (!["PROPOSE", "ACCEPT", "REJECT", "WITHDRAW", "CORRECT"].includes(action)) {
        throw new HttpsError("invalid-argument", "Unknown date action.");
    }
    let range: {arrivalDate: number; departureDate: number} | undefined;
    if (action === "PROPOSE" || action === "CORRECT") {
        try { range = dateRange(input.arrival, input.departure); }
        catch (error) { throw new HttpsError("invalid-argument", (error as Error).message); }
    }
    const ref = db.collection("berth_booking_requests").doc(requestId);
    const proposalId = randomBytes(16).toString("hex");
    const uid = call.auth.uid;
    const result = await db.runTransaction(async tx => {
        const snapshot = await tx.get(ref);
        const data = snapshot.data();
        if (!data || data.clientId !== clientId) throw new HttpsError("not-found", "Request not found in this marina.");
        if (!editableRequest(data)) throw new HttpsError("failed-precondition", "This request is already processed.");
        const now = Date.now();
        const base = {lastModified: now};
        if (action === "CORRECT" || action === "PROPOSE") {
            if (data.dateProposal?.state === "PENDING") throw new HttpsError("failed-precondition", "Resolve or withdraw the current proposal first.");
            if (action === "CORRECT") {
                tx.update(ref, {...base, ...range, status: "REVIEWING", dateProposal: admin.firestore.FieldValue.delete()});
                tx.set(ref.collection("date_actions").doc(proposalId), {action, ...range, recordedBy: uid, recordedAt: now});
                return {kind: "CORRECT"};
            }
            if (String(data.source).toUpperCase() !== "WHATSAPP" || !normaliseWhatsAppPhone(data.senderPhone)) {
                throw new HttpsError("failed-precondition", "A WhatsApp request with a valid sender number is required.");
            }
            const parsed = parseBookingMessage(data);
            const originalArrival = data.arrivalDate ?? parsed.arrivalDate ?? null;
            const originalDeparture = data.departureDate ?? parsed.departureDate ?? null;
            const client = await tx.get(db.collection("clients").where("id", "==", clientId).limit(1));
            const marina = templateText(client.docs[0]?.data().name, "your marina");
            const proposal = {id: proposalId, state: "PENDING", delivery: "SENDING", ...range,
                originalArrival, originalDeparture, createdAt: now, createdBy: uid};
            tx.update(ref, {...base, status: "AWAITING_OWNER", dateProposal: proposal});
            tx.set(ref.collection("date_actions").doc(proposalId), {...proposal, action, recipientPhone: data.senderPhone});
            return {kind: "PROPOSE", phone: normaliseWhatsAppPhone(data.senderPhone)!, parameters: [
                templateText(data.requestUuid, requestId), templateText(data.vesselName, "your vessel"), marina,
                formatBookingDate(originalArrival), formatBookingDate(originalDeparture),
                formatBookingDate(range!.arrivalDate), formatBookingDate(range!.departureDate)
            ]};
        }
        let proposal;
        try { proposal = matchingProposal(data, input.proposalId); }
        catch (error) { throw new HttpsError("failed-precondition", (error as Error).message); }
        if (proposal.delivery === "SENDING" && !(action === "WITHDRAW" && Date.now() - proposal.createdAt > 120000)) throw new HttpsError("failed-precondition", "Sending is still in progress. Refresh before taking action.");
        if (action === "ACCEPT" || action === "REJECT") {
            if (proposal.delivery !== "SENT") throw new HttpsError("failed-precondition", "The proposal has not been successfully submitted to WhatsApp.");
            if (typeof input.responseNote !== "string" || !input.responseNote.trim() || input.responseNote.length > 1000) {
                throw new HttpsError("invalid-argument", "Record the owner's reply (up to 1000 characters).");
            }
        }
        const updated = {...proposal, state: action === "ACCEPT" ? "ACCEPTED" : action === "REJECT" ? "REJECTED" : "WITHDRAWN",
            recordedBy: uid, recordedAt: now, responseNote: String(input.responseNote || "").trim()};
        tx.update(ref, {...base, status: "REVIEWING", dateProposal: updated,
            ...(action === "ACCEPT" ? {arrivalDate: proposal.arrivalDate, departureDate: proposal.departureDate} : {})});
        tx.set(ref.collection("date_actions").doc(proposal.id), updated, {merge: true});
        return {kind: action};
    });
    if (result.kind !== "PROPOSE") return {ok: true};
    let delivery = "SENT", messageId = "", errorMessage = "";
    try {
        messageId = await sendBookingDecision(result.phone!, "berth_booking_alternative_dates", result.parameters!);
    } catch (error) {
        // A network error may occur after Meta receives the message. Never auto-retry.
        delivery = "FAILED_OR_UNKNOWN";
        errorMessage = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    }
    await db.runTransaction(async tx => {
        const snapshot = await tx.get(ref);
        if (snapshot.get("dateProposal.id") !== proposalId) return;
        tx.update(ref, {"dateProposal.delivery": delivery, "dateProposal.messageId": messageId,
            "dateProposal.error": errorMessage, "dateProposal.deliveryUpdatedAt": Date.now(), lastModified: Date.now()});
        tx.set(ref.collection("date_actions").doc(proposalId), {delivery, messageId, error: errorMessage}, {merge: true});
    });
    return {ok: delivery === "SENT", delivery};
});

export {whatsappWebhook} from "./whatsappWebhook";

export {reviewWhatsAppReply} from "./reviewWhatsAppReply";

export {notifyWebBookingRequest, notifyWebBookingReply, notifyWebUnmatchedBookingReply} from "./bookingWebNotifications";
export {declineBookingRequest, createBookingDemandTest} from "./bookingDemand";


// MarinaControl procedure library
export {
    uploadProcedure,
    listProcedures,
    getProcedure,
    controlProcedure,
    downloadProcedure,
    searchProcedures,
    askProcedures
} from "./procedures";

export {listMarinaLifecycle, getMarinaLifecyclePreview, changeMarinaLifecycle, continueMarinaDeletion} from "./marinaLifecycle";

// MarinaControl virtual yard storage
export {getYardStorage, changeYardStorage} from "./yardStorage";

export {getYardWorkPackages, changeYardWorkPackages} from "./yardWorkPackages";

export {getYardEstimates,changeYardEstimate} from "./yardEstimates";

export {getYardJobCosts,changeYardJobCost} from "./yardJobCosts";

export {getYardInvoicePreparation,createYardPackageInvoice} from "./yardPackageInvoices";

export {getYardMapLayout,changeYardMapLayout} from "./yardMapLayout";

export {getBerthMapLayout,changeBerthMapLayout} from "./berthMapLayout";

export { createBitPaySandboxCheckout,getBitPaySandboxCheckout,} from "./paymentFoundation";

export {scanBerthPlan} from "./berthPlanOcr";
export {getAccountDeletionPreview, deleteMyAccount, processAccountDeletionJob} from "./accountDeletion";

export {getMarinaSetup, setMarinaSetupStep} from "./marinaSetup";

export {submitDockWalkInspection} from "./dockWalkOffline";

// Focused marina Staff work and explicit crew account links.
export {staffWork} from "./staffWork";

export {dockWalkReview,notifyDockWalkIssue} from "./dockWalkReview";

export {inspectionWork} from "./inspectionWork";

export {getBoatLifecyclePreview,changeBoatLifecycle,continueBoatDeletion,processBoatLifecycleJob,retryBoatLifecycleJobs} from "./boatLifecycle";
