"use client";

import { useMemo, useState } from "react";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input, Label, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { newId } from "@/lib/store/storage";
import type { SalesPhone } from "@/lib/types";

export function SalesPhoneAdmin() {
  const { data, commit } = useAppData();
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<SalesPhone | null>(null);

  const phones = useMemo(() => data?.salesPhones ?? [], [data?.salesPhones]);
  const employees = useMemo(
    () => data?.employees.filter((e) => e.isActive) ?? [],
    [data?.employees],
  );
  const phonePagination = useListPagination(phones);

  if (!data) return null;

  function openNew() {
    setForm({
      id: newId(),
      number: "",
      label: "",
      ownerUsername: employees[0]?.username ?? "",
      isActive: true,
    });
    setModal(true);
  }

  function save() {
    if (!form) return;
    const list = [...phones];
    const idx = list.findIndex((p) => p.id === form.id);
    if (idx >= 0) list[idx] = form;
    else list.push(form);
    commit({ ...data, salesPhones: list });
    setModal(false);
  }

  return (
    <Card className="p-4">
      <CardHeader
        title="영업 전화번호"
        action={
          <Button size="sm" type="button" onClick={openNew}>
            번호 추가
          </Button>
        }
      />
      <p className="mb-3 text-xs text-slate-500">
        번호별 담당 직원을 지정합니다. 담당자는 「전화량 등록」에서 일별 통화
        수를 입력합니다.
      </p>
      <PhoneTable
        pagination={phonePagination}
        employees={employees}
        onEdit={(p) => {
          setForm({ ...p });
          setModal(true);
        }}
      />
      <Modal open={modal} title="영업 번호" onClose={() => setModal(false)}>
        {form ? (
          <>
            <div className="space-y-3">
              <div>
                <Label>전화번호</Label>
                <Input
                  value={form.number}
                  onChange={(e) => setForm({ ...form, number: e.target.value })}
                  placeholder="010-0000-0000"
                />
              </div>
              <div>
                <Label>표시 이름</Label>
                <Input
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="분양 상담 1번"
                />
              </div>
              <div>
                <Label>담당 직원</Label>
                <Select
                  value={form.ownerUsername}
                  onChange={(e) =>
                    setForm({ ...form, ownerUsername: e.target.value })
                  }
                >
                  {employees.map((e) => (
                    <option key={e.username} value={e.username}>
                      {e.name} ({e.username})
                    </option>
                  ))}
                </Select>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
                사용 중
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" type="button" onClick={() => setModal(false)}>
                취소
              </Button>
              <Button type="button" onClick={save}>
                저장
              </Button>
            </div>
          </>
        ) : null}
      </Modal>
    </Card>
  );
}

function PhoneTable({
  pagination,
  employees,
  onEdit,
}: {
  pagination: ReturnType<typeof useListPagination<SalesPhone>>;
  employees: { username: string; name: string }[];
  onEdit: (p: SalesPhone) => void;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-100">
      <div className="overflow-x-auto">
      <table className="data-table min-w-full">
        <thead>
          <tr>
            <th>번호</th>
            <th>이름</th>
            <th>담당</th>
            <th>상태</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {pagination.pagedItems.map((p) => {
            const owner = employees.find((e) => e.username === p.ownerUsername);
            return (
              <tr key={p.id}>
                <td>{p.number}</td>
                <td>{p.label}</td>
                <td>{owner?.name ?? p.ownerUsername}</td>
                <td>{p.isActive ? "사용" : "중지"}</td>
                <td>
                  <Button size="sm" variant="secondary" type="button" onClick={() => onEdit(p)}>
                    수정
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <ListPaginationBar pagination={pagination} />
    </section>
  );
}