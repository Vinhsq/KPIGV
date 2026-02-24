import { User, KpiCategory, KpiRecord, AppStats } from '../types';

// ============ SEED DATA ============

const SEED_USERS: User[] = [
    { id: 1, username: 'giangvien1', full_name: 'Nguyễn Văn A', role: 'LECTURER', department: 'Công nghệ phần mềm' },
    { id: 2, username: 'truongbomon', full_name: 'Trần Thị B', role: 'DEPT_HEAD', department: 'Công nghệ phần mềm' },
    { id: 3, username: 'canbokhoa', full_name: 'Lê Văn C', role: 'FACULTY_ADMIN', department: 'Khoa CNTT' },
];

const SEED_CATEGORIES: KpiCategory[] = [
    { id: 1, name: 'Giảng dạy', icon: 'BookOpen', color: '#3b82f6', group_type: 'TEACHING' },
    { id: 2, name: 'Nghiên cứu khoa học', icon: 'FlaskConical', color: '#10b981', group_type: 'RESEARCH' },
    { id: 3, name: 'Chính trị tư tưởng', icon: 'ShieldCheck', color: '#f59e0b', group_type: 'OTHERS' },
    { id: 4, name: 'Phẩm chất đạo đức', icon: 'Heart', color: '#ec4899', group_type: 'OTHERS' },
    { id: 5, name: 'Chấp hành kỷ luật', icon: 'Gavel', color: '#6366f1', group_type: 'OTHERS' },
    { id: 6, name: 'Nền nếp, lịch sinh hoạt', icon: 'Calendar', color: '#8b5cf6', group_type: 'OTHERS' },
];

// ============ PERSISTENCE HELPERS ============

const STORAGE_KEYS = {
    records: 'kpi_records',
    approvals: 'kpi_approvals',
    currentUserId: 'kpi_current_user',
    nextRecordId: 'kpi_next_record_id',
};

function loadFromStorage<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function saveToStorage(key: string, value: unknown): void {
    localStorage.setItem(key, JSON.stringify(value));
}

// ============ IN-MEMORY STATE ============

let records: KpiRecord[] = loadFromStorage<KpiRecord[]>(STORAGE_KEYS.records, []);
let nextRecordId: number = loadFromStorage<number>(STORAGE_KEYS.nextRecordId, 1);
let currentUserId: number = loadFromStorage<number>(STORAGE_KEYS.currentUserId, 1);

// ============ PUBLIC API ============

export function getMe(): User {
    return SEED_USERS.find(u => u.id === currentUserId) || SEED_USERS[0];
}

export function getUsers(): User[] {
    return SEED_USERS;
}

export function loginAs(id: number): User {
    currentUserId = id;
    saveToStorage(STORAGE_KEYS.currentUserId, currentUserId);
    return getMe();
}

export function getCategories(): KpiCategory[] {
    return SEED_CATEGORIES;
}

export function getRecords(lecturerId: number, role: string, department: string): KpiRecord[] {
    let filtered = records;
    if (role === 'LECTURER') {
        filtered = records.filter(r => r.lecturer_id === lecturerId);
    } else if (role === 'DEPT_HEAD') {
        // For dept head, show records from users in the same department
        const deptUserIds = SEED_USERS.filter(u => u.department === department).map(u => u.id);
        filtered = records.filter(r => deptUserIds.includes(r.lecturer_id));
    }
    // FACULTY_ADMIN sees all
    return [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function createRecord(data: {
    lecturer_id: number;
    title: string;
    category_id: string;
    description: string;
    evidence_url: string;
    period_type: string;
    period_value: string;
    score: number;
}): { id: number } {
    const cat = SEED_CATEGORIES.find(c => c.id === Number(data.category_id));
    const lecturer = SEED_USERS.find(u => u.id === data.lecturer_id);

    const newRecord: KpiRecord = {
        id: nextRecordId++,
        lecturer_id: data.lecturer_id,
        lecturer_name: lecturer?.full_name || '',
        title: data.title,
        category_id: Number(data.category_id),
        category_name: cat?.name || '',
        category_icon: cat?.icon || 'FileText',
        category_color: cat?.color || '#64748b',
        description: data.description,
        evidence_url: data.evidence_url,
        status: 'PENDING',
        score: data.score,
        period_type: data.period_type as KpiRecord['period_type'],
        period_value: data.period_value,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
    };

    records.push(newRecord);
    saveToStorage(STORAGE_KEYS.records, records);
    saveToStorage(STORAGE_KEYS.nextRecordId, nextRecordId);
    return { id: newRecord.id };
}

export function approveRecord(
    recordId: number,
    _approverId: number,
    level: string,
    status: 'APPROVED' | 'REJECTED',
): { success: boolean } {
    const record = records.find(r => r.id === recordId);
    if (!record) return { success: false };

    if (status === 'APPROVED') {
        record.status = level === 'DEPT' ? 'DEPT_APPROVED' : 'FACULTY_APPROVED';
    } else {
        record.status = 'REJECTED';
    }
    record.updated_at = new Date().toISOString();

    saveToStorage(STORAGE_KEYS.records, records);
    return { success: true };
}

export function getStats(): AppStats {
    const total = records.length;
    const pending = records.filter(r => r.status === 'PENDING').length;
    const approved = records.filter(r => r.status === 'FACULTY_APPROVED').length;
    const rejected = records.filter(r => r.status === 'REJECTED').length;

    const byCategory = SEED_CATEGORIES.map(c => ({
        name: c.name,
        value: records.filter(r => r.category_id === c.id).length,
    }));

    return {
        summary: { total, pending, approved, rejected },
        byCategory,
    };
}
