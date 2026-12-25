/** Shown while there is nothing to display yet. */
export default function LoadState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (!failed) {
    return <p role="status" className="rounded-xl bg-white p-8 text-center text-gray-500 shadow">Carregando...</p>;
  }
  return (
    <div role="alert" className="rounded-xl bg-white p-8 text-center text-red-700 shadow">
      <p>Não foi possível carregar os dados.</p>
      <button type="button" onClick={onRetry} className="mt-3 text-sm font-semibold text-[#0a7f86] hover:underline">
        Tentar de novo
      </button>
    </div>
  );
}
