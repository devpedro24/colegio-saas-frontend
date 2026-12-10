import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { api } from "@/lib/api/client";
import { PageTitle } from "@/_metronic/layout/core";
import { Content } from "@/_metronic/layout/components/content";
import { AuditDetail } from "./AuditDetail";
import { AUDIT_TIME_ZONE, auditActivity, auditActions, auditActor, auditTimestamp, type AuditEntry } from "./auditPresentation";
const initial = {
  colegio_slug: "",
  actor: "",
  rol: "",
  accion: "",
  recurso: "",
  desde: "",
  hasta: "",
};

export default function AuditoriaPage() {
  const intl = useIntl();
  const t = (id: string) => intl.formatMessage({ id });
  const [draft, setDraft] = useState(initial);
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const tenants = useQuery({
    queryKey: ["audit-tenants"],
    queryFn: () =>
      api.get<{ data: { slug: string; name: string }[] }>(
        "/platform/auditoria/colegios",
      ),
  });
  const params = new URLSearchParams({ page: String(page), per_page: "25", timezone: AUDIT_TIME_ZONE });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const logs = useQuery({
    queryKey: ["audit", filters, page],
    queryFn: () =>
      api.get<{
        data: AuditEntry[];
        current_page: number;
        last_page: number;
        total: number;
      }>(`/platform/auditoria?${params}`),
  });
  const school = filters.colegio_slug
    ? tenants.data?.data.find((item) => item.slug === filters.colegio_slug)?.name ?? filters.colegio_slug
    : t("audit.platform");
  function submit(event: FormEvent) {
    event.preventDefault();
    setFilters({ ...draft });
    setPage(1);
  }
  return (
    <>
      <PageTitle>{t("audit.title")}</PageTitle>
      <Content>
        <div className="card mb-6">
          <div className="card-body">
            <h2>{t("audit.title")}</h2>
            <p className="text-muted">{t("audit.description")}</p>
            <form onSubmit={submit} className="row g-4">
              <div className="col-md-4">
                <label htmlFor="audit-tenant" className="form-label">
                  {t("audit.school")}
                </label>
                <select
                  id="audit-tenant"
                  className="form-select"
                  value={draft.colegio_slug}
                  onChange={(e) =>
                    setDraft({ ...draft, colegio_slug: e.target.value })
                  }
                >
                  <option value="">{t("audit.platform")}</option>
                  {tenants.data?.data.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              {(
                ["actor", "rol", "accion", "recurso", "desde", "hasta"] as const
              ).map((field) => (
                <div className="col-md-4" key={field}>
                  <label className="form-label" htmlFor={`audit-${field}`}>
                    {t(`audit.${field}`)}
                  </label>
                  {field === "accion" ? (
                    <select
                      id="audit-accion"
                      className="form-select"
                      value={draft.accion}
                      onChange={(e) => setDraft({ ...draft, accion: e.target.value })}
                    >
                      <option value="">{t("audit.allActions")}</option>
                      {auditActions.map((action) => <option key={action} value={action}>{t(`audit.filterAction.${action}`)}</option>)}
                    </select>
                  ) : <input
                    id={`audit-${field}`}
                    type={
                      field === "desde" || field === "hasta" ? "date" : "text"
                    }
                    className="form-control"
                    value={draft[field]}
                    onChange={(e) =>
                      setDraft({ ...draft, [field]: e.target.value })
                    }
                  />}
                </div>
              ))}
              <div className="col-12 d-flex gap-3">
                <button className="btn btn-primary" disabled={logs.isFetching}>
                  {t("audit.filter")}
                </button>
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setDraft(initial);
                    setFilters(initial);
                    setPage(1);
                  }}
                >
                  {t("audit.clear")}
                </button>
              </div>
            </form>
          </div>
        </div>
        {(logs.error || tenants.error) && (
          <div className="alert alert-danger" role="alert">
            {(logs.error || tenants.error)?.message}
          </div>
        )}
        <div className="card">
          <div className="card-body">
            {logs.isLoading ? (
              <div role="status">{t("common.pleaseWait")}</div>
            ) : (
              <>
                <div className="table-responsive">
                  <table className="table table-row-dashed align-middle gs-3 gy-4">
                    <thead>
                      <tr>
                        <th scope="col" className="text-nowrap">
                          {t("audit.date")}
                          <small className="text-muted d-block">{t("audit.timeZone")}</small>
                        </th>
                        <th scope="col">{t("audit.actor")}</th>
                        <th scope="col">{t("audit.activity")}</th>
                        <th scope="col" className="text-end">{t("audit.details")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.data?.data.map((entry) => {
                        const timestamp = auditTimestamp(entry.created_at, intl);
                        const actor = auditActor(entry, intl);
                        return (
                          <tr key={entry.id}>
                            <td className="text-nowrap">
                              <time dateTime={entry.created_at}>
                                <span className="d-block fw-semibold">{timestamp.date}</span>
                                <span className="d-block text-gray-700">{timestamp.time}</span>
                              </time>
                            </td>
                            <td className="text-break">
                              {actor.name}
                              <small className="d-block text-gray-700">{actor.role}</small>
                            </td>
                            <td className="fw-semibold">{auditActivity(entry, intl)}</td>
                            <td className="text-end">
                              <button
                                type="button"
                                className="btn btn-sm btn-light-primary"
                                onClick={() => setSelected(entry)}
                              >
                                {t("audit.details")}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {logs.data?.data.length === 0 && (
                  <p className="text-center text-muted py-10">
                    {t("audit.empty")}
                  </p>
                )}
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-5">
                  <span>
                    {intl.formatNumber(logs.data?.total ?? 0)} {t("audit.records")}
                  </span>
                  <div className="d-flex gap-3 align-items-center">
                    <button
                      className="btn btn-light btn-sm"
                      disabled={page <= 1 || logs.isFetching}
                      onClick={() => setPage(page - 1)}
                      aria-label={t("audit.previous")}
                    >
                      <i className="ki-outline ki-left" aria-hidden="true" />
                    </button>
                    <span>
                      {page} / {logs.data?.last_page ?? 1}
                    </span>
                    <button
                      className="btn btn-light btn-sm"
                      disabled={
                        page >= (logs.data?.last_page ?? 1) || logs.isFetching
                      }
                      onClick={() => setPage(page + 1)}
                      aria-label={t("audit.next")}
                    >
                      <i className="ki-outline ki-right" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        {selected && <AuditDetail entry={selected} school={school} onClose={() => setSelected(null)} />}
      </Content>
    </>
  );
}
