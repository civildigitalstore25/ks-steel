export interface User {
  id: number;
  email: string;
  passwordHash: string;
  role: "superadmin" | "admin";
  createdAt: Date;
  updatedAt: Date;
  mustChangePassword?: boolean;
}

export interface UserDTO {
  id: string;
  email: string;
  role: string;
}

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  role: "superadmin" | "admin";
  must_change_password: number;
  created_at: Date;
  updated_at: Date;
}

export function rowToUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
