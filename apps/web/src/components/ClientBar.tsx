"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { api, Organization } from "@/services/api";
import { chooseClient, getChosenClient } from "@/services/session";

/** Names the client whose data is on screen; the master account can change it. */
export function ClientBar() {
  const { user } = useAuth();
  const isMaster = (user?.access_level ?? 0) >= 5;
  const [clients, setClients] = useState<Organization[]>([]);

  useEffect(() => {
    if (!isMaster) return;
    let active = true;
    api.getOrganizations()
      .then((items) => {
        if (active) setClients(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isMaster]);

  if (!user) return null;
  const currentId = Number(getChosenClient() ?? user.organization_id ?? 0);
  const chosen = clients.find((item) => item.id === currentId);
  const name = chosen?.name ?? (isMaster ? null : user.organization_name);
  const isDemo = chosen ? chosen.is_demo : !isMaster && user.organization_is_demo;
  if (!name && !clients.length) return null;

  return (
    <div className="border-b border-gray-200 bg-white px-4 py-2 text-sm sm:px-6">
      <div className="flex flex-wrap items-center gap-2 text-gray-600">
        <label htmlFor="client-choice" className="font-medium">Cliente</label>
        {isMaster ? (
          <select
            id="client-choice"
            value={currentId || ""}
            onChange={(event) => {
              chooseClient(Number(event.target.value));
              // Every page must load again, or data from two clients could mix on screen.
              window.location.reload();
            }}
            className="min-w-0 max-w-full rounded-lg border border-gray-300 bg-white px-2 py-1 font-semibold text-gray-900"
          >
            {!chosen && <option value="" disabled>Escolha um cliente</option>}
            {clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        ) : (
          <output id="client-choice" className="font-semibold text-gray-900">{name}</output>
        )}
      </div>
      {isDemo && (
        <p role="note" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-950">
          Demonstração com dados fictícios. Nada aqui representa um cliente real.
        </p>
      )}
    </div>
  );
}

const CLIENT_FREE_ROUTES = ["/settings", "/notifications", "/access-control", "/service-orders", "/strategic-moats"];

export function needsClient(pathname: string): boolean {
  return !CLIENT_FREE_ROUTES.includes(pathname);
}

/** Accounts that are not linked to a client yet get an explanation instead of errors. */
export function ClientGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user || user.organization_id || getChosenClient()) return <>{children}</>;
  return (
    <section className="mx-auto max-w-xl rounded-xl bg-white p-8 text-center shadow">
      <h1 className="text-xl font-bold text-gray-900">Sua conta ainda não está ligada a um cliente</h1>
      <p className="mt-3 text-gray-600">
        A equipe da OPSPECTA precisa ligar sua conta à sua empresa antes de mostrar os dados.
        Escreva para contato@opspecta.com.br.
      </p>
    </section>
  );
}
