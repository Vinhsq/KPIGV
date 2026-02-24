export interface User {
  id: number;
  username: string;
  full_name: string;
  role: 'LECTURER' | 'DEPT_HEAD' | 'FACULTY_ADMIN';
  department: string;
}

export interface KpiCategory {
  id: number;
  name: string;
  icon: string;
  color: string;
  group_type: 'TEACHING' | 'RESEARCH' | 'OTHERS';
}

export interface KpiRecord {
  id: number;
  lecturer_id: number;
  lecturer_name?: string;
  title: string;
  category_id: number;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  description: string;
  evidence_url: string;
  status: 'PENDING' | 'DEPT_APPROVED' | 'FACULTY_APPROVED' | 'REJECTED';
  score: number;
  period_type: 'WEEK' | 'MONTH' | 'YEAR';
  period_value: string;
  created_at: string;
  updated_at: string;
}

export interface Approval {
  id: number;
  record_id: number;
  approver_id: number;
  level: 'DEPT' | 'FACULTY';
  status: 'APPROVED' | 'REJECTED';
  comment: string;
  created_at: string;
}

export interface AppStats {
    summary: {
        total: number;
        pending: number;
        approved: number;
        rejected: number;
    };
    byCategory: { name: string; value: number }[];
}
