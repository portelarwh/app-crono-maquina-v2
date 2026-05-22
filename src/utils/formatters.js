export function formatNumber(value, fallback = 0, digits = 1) {
    const parsed = parseFloat(String(value ?? '').replace(',', '.').trim());
    return Number.isFinite(parsed) ? parsed.toFixed(digits).replace('.', ',') : fallback.toFixed(digits).replace('.', ',');
}

export function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
}

export function generateId() {
    return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export function formatClock(ms, showCentiseconds = false) {
    const validMs = Math.max(0, Math.floor(ms || 0));
    const s = Math.floor(validMs / 1000);
    const m = Math.floor(s / 60);
    const ss = s % 60;
    const cent = Math.floor((validMs % 1000) / 10);
    
    const base = `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    return showCentiseconds ? `${base}.${String(cent).padStart(2, '0')}` : base;
}