export const memberStatuses = ['Active', 'Withdrawn', 'Terminated', 'Abandoned'];

export function normalizeMemberStatus(value) {
  const status = String(value ?? '').trim().toLowerCase();
  return status ? memberStatuses.find(label => label.toLowerCase() === status) : 'Active';
}

export function isVisibleMember(member) {
  return !member.removedAt && Number(member.isActive) !== 0;
}
