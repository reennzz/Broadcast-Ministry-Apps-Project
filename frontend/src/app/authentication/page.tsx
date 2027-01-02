"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, useAuth, useGuard } from "@/components/auth-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";

type AuthUserRow = {
  id: string;
  username: string;
  email: string | null;
  role: string;
};

const ROLE_OPTIONS = [
  { value: "ADMIN", label: "admin" },
  { value: "PIC Barat", label: "PIC Barat" },
  { value: "PIC Utara", label: "PIC Utara" },
] as const;

const PAGE_SIZE = 10;

export default function AuthenticationPage() {
  const auth = useAuth();
  const guard = useGuard();
  const guardRef = useRef(guard);
  guardRef.current = guard;

  const [users, setUsers] = useState<AuthUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emailSort, setEmailSort] = useState<"asc" | "desc" | null>(null);
  const [page, setPage] = useState(0);

  const [editing, setEditing] = useState<AuthUserRow | null>(null);
  const [formUsername, setFormUsername] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState<string>("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<AuthUserRow[]>("/auth/users");
      setUsers(data);
    } catch (err) {
      if (!guardRef.current(err)) {
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!auth.ready) return;
    if (!auth.canManageMaintenance) {
      setLoading(false);
      return;
    }
    void loadUsers();
  }, [auth.ready, auth.canManageMaintenance, loadUsers]);

  const sortedUsers = useMemo(() => {
    if (!emailSort) return users;
    return [...users].sort((a, b) => {
      const emailA = (a.email ?? "").toLowerCase();
      const emailB = (b.email ?? "").toLowerCase();
      return emailSort === "asc"
        ? emailA.localeCompare(emailB)
        : emailB.localeCompare(emailA);
    });
  }, [users, emailSort]);

  const totalPages = Math.max(1, Math.ceil(sortedUsers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const paginatedUsers = sortedUsers.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE,
  );

  function openEditDialog(user: AuthUserRow) {
    setEditing(user);
    setFormUsername(user.username);
    setFormEmail(user.email ?? "");
    setFormRole(user.role);
    setFormError("");
  }

  function closeEditDialog() {
    if (saving || deleting) return;
    setDeleteConfirmOpen(false);
    setEditing(null);
    setFormError("");
  }

  async function handleDelete() {
    if (!editing || deleting) return;
    setDeleting(true);
    setFormError("");
    try {
      await api<{ ok: boolean; id: string }>(`/auth/users/${editing.id}`, {
        method: "DELETE",
      });
      setUsers((prev) => prev.filter((row) => row.id !== editing.id));
      toast.success(`Akun ${editing.username} berhasil dihapus.`);
      setDeleteConfirmOpen(false);
      setEditing(null);
    } catch (err) {
      if (!guardRef.current(err)) {
        const message = errorMessage(err);
        setFormError(message);
        toast.error(message);
      }
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  function toggleEmailSort() {
    setEmailSort((prev) => (prev === "asc" ? "desc" : "asc"));
    setPage(0);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;

    const trimmedUsername = formUsername.trim();
    const trimmedEmail = formEmail.trim();

    if (!trimmedUsername) {
      setFormError("Username wajib diisi.");
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError("Format email tidak valid.");
      return;
    }
    if (!formRole) {
      setFormError("Pilih salah satu role.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const updated = await api<AuthUserRow>(`/auth/users/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          username: trimmedUsername,
          email: trimmedEmail || null,
          role: formRole,
        }),
      });
      setUsers((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      toast.success("Perubahan akun berhasil disimpan.");
      setEditing(null);
    } catch (err) {
      if (!guard(err)) {
        const message = errorMessage(err);
        setFormError(message);
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  }

  if (auth.ready && !auth.canManageMaintenance) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-950">
          Authentication
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Menu ini hanya dapat diakses oleh akun admin dan darren.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-950">
          Authentication
        </h1>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-md border border-neutral-200">
          <Table className="[&_td]:border-r [&_td]:border-neutral-200 [&_td:last-child]:border-r-0 [&_th]:border-r [&_th]:border-neutral-200 [&_th:last-child]:border-r-0">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-4 font-semibold">Username</TableHead>
                <TableHead className="px-4 font-semibold">
                  <button
                    type="button"
                    onClick={toggleEmailSort}
                    className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-neutral-900 transition-colors hover:text-neutral-600"
                  >
                    Email
                    <ArrowUpDown className="size-3.5" aria-hidden="true" />
                  </button>
                </TableHead>
                <TableHead className="px-4 font-semibold">Role</TableHead>
                <TableHead className="w-12 px-4 text-right">
                  <span className="sr-only">Action</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-24 px-4">
                    <div className="flex items-center justify-center">
                      <Spinner className="size-6 text-neutral-900" />
                    </div>
                  </TableCell>
                </TableRow>
              ) : paginatedUsers.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={4}
                    className="h-24 px-4 text-center text-sm text-neutral-500"
                  >
                    Belum ada data akun.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="px-4 font-medium text-neutral-900">
                      {user.username}
                    </TableCell>
                    <TableCell className="px-4 text-neutral-700">
                      {user.email || "-"}
                    </TableCell>
                    <TableCell className="px-4">
                      <Badge
                        variant={
                          user.role === "ADMIN" ? "default" : "secondary"
                        }
                      >
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Kelola akun ${user.username}`}
                        onClick={() => openEditDialog(user)}
                      >
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 0}
            onClick={() => setPage((prev) => Math.max(0, prev - 1))}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages - 1}
            onClick={() =>
              setPage((prev) => Math.min(totalPages - 1, prev + 1))
            }
          >
            Next
          </Button>
        </div>
      </div>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) closeEditDialog();
        }}
      >
        <DialogContent onClose={closeEditDialog} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Account</DialogTitle>
            <DialogDescription>
              Perbarui informasi akun dan role pengguna
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="auth-username">Username</Label>
                <Input
                  id="auth-username"
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  placeholder="username"
                  disabled={saving}
                  autoComplete="off"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="auth-email">Email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="nama@example.com"
                  disabled={saving}
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="border-t border-neutral-200 pt-5">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-neutral-950">Role</h3>
                <p className="text-sm text-neutral-500">
                  Pilih role yang diberikan untuk akun ini
                </p>
              </div>

              <div className="space-y-2.5">
                {ROLE_OPTIONS.map((option) => {
                  const checkboxId = `auth-role-${option.value.replace(/\s+/g, "-").toLowerCase()}`;
                  const checked = formRole === option.value;
                  return (
                    <div
                      key={option.value}
                      className="flex items-center gap-2.5"
                    >
                      <Checkbox
                        id={checkboxId}
                        checked={checked}
                        disabled={saving}
                        onCheckedChange={(nextChecked) => {
                          setFormRole(nextChecked ? option.value : "");
                        }}
                      />
                      <Label
                        htmlFor={checkboxId}
                        className="cursor-pointer font-normal text-neutral-900"
                      >
                        {option.label}
                      </Label>
                    </div>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p className="text-sm text-red-600" role="alert">
                {formError}
              </p>
            )}

            <DialogFooter className="justify-between pt-1">
              <div className="flex items-center gap-2">
                <Button type="submit" disabled={saving || deleting}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving || deleting}
                  onClick={closeEditDialog}
                >
                  Cancel
                </Button>
              </div>
              <Button
                type="button"
                variant="destructive"
                disabled={saving || deleting}
                onClick={() => setDeleteConfirmOpen(true)}
              >
                Delete Account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteConfirmOpen}
        onOpenChange={(open) => {
          if (!deleting) setDeleteConfirmOpen(open);
        }}
      >
        <AlertDialogContent className="z-[81]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Account?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun{" "}
              <span className="font-semibold text-neutral-900">
                {editing?.username}
              </span>{" "}
              akan dihapus permanen dari database. Tindakan ini tidak dapat
              dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={deleting}
              onClick={() => setDeleteConfirmOpen(false)}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={() => void handleDelete()}
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
