// Render locally so the browser shapes Arabic and other scripts without loading remote fonts.
function pdfPage(image) {
    const parts = [];
    const offsets = [];
    let length = 0;

    function write(value) {
        parts.push(value);
        length += value.length;
    }

    function object(number, content) {
        offsets.push(length);
        write(number + ' 0 obj\n' + content + '\nendobj\n');
    }

    write('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    object(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] '
        + '/Resources << /XObject << /PageImage 4 0 R >> >> /Contents 5 0 R >>');
    offsets.push(length);
    write('4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 '
        + '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '
        + image.length + ' >>\nstream\n');
    write(image);
    write('\nendstream\nendobj\n');
    const draw = 'q 595 0 0 842 0 0 cm /PageImage Do Q';
    object(5, '<< /Length ' + draw.length + ' >>\nstream\n' + draw + '\nendstream');
    const start = length;
    write('xref\n0 6\n0000000000 65535 f \n');
    for (const offset of offsets) {
        write(String(offset).padStart(10, '0') + ' 00000 n \n');
    }
    write('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF');
    return new Blob(parts, {type: 'application/pdf'});
}

export function saveInvoice(title, lines, description, rtl) {
    const page = document.createElement('canvas');
    page.width = 1190;
    page.height = 1684;
    const context = page.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, page.width, page.height);
    context.direction = rtl ? 'rtl' : 'ltr';
    context.textAlign = 'start';
    const x = rtl ? 1100 : 90;
    context.fillStyle = '#142939';
    context.fillRect(0, 0, page.width, 215);
    context.fillStyle = '#7dd3fc';
    context.font = 'bold 30px sans-serif';
    context.fillText('MarinaControl', x, 78);
    context.fillStyle = '#ffffff';
    context.font = 'bold 48px sans-serif';
    context.fillText(title, x, 156, 1010);
    let y = 295;
    context.fillStyle = '#192f42';
    for (const line of lines) {
        context.font = y === 295 ? 'bold 36px sans-serif' : '29px sans-serif';
        context.fillText(line, x, y, 1010);
        y += 63;
    }

    context.fillStyle = '#cddbe4';
    context.fillRect(90, y, 1010, 2);
    y += 58;
    context.fillStyle = '#344e61';
    context.font = '25px sans-serif';
    let line = '';
    for (const character of description.replace(/\s+/g, ' ')) {
        if (context.measureText(line + character).width > 1000) {
            context.fillText(line, x, y);
            y += 35;
            line = '';
        }
        line += character;
    }
    context.fillText(line, x, y);
    const encoded = page.toDataURL('image/jpeg', 0.94).split(',')[1];
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    const url = URL.createObjectURL(pdfPage(bytes));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'MarinaControl-Invoice-' + Date.now() + '.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
