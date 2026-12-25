import { api } from "@/services/api";
import { endSession, keepSessionAlive, renewAccess } from "@/services/session";

const fetchMock = jest.fn();
const reply = (status: number, body: object = {}) =>
  ({ ok: status < 400, status, json: async () => body, text: async () => "" }) as Response;

beforeEach(() => {
  Object.defineProperty(globalThis, "fetch", { configurable: true, writable: true, value: fetchMock });
  fetchMock.mockReset();
  sessionStorage.setItem("auth_token", "old");
});

it("shares one renewal between simultaneous callers", async () => {
  fetchMock.mockResolvedValue(reply(200, { access_token: "new" }));
  expect(await Promise.all([renewAccess(), renewAccess()])).toEqual(["active", "active"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(sessionStorage.getItem("auth_token")).toBe("new");
});

it("renews an expired token and repeats the request once", async () => {
  fetchMock
    .mockResolvedValueOnce(reply(401))
    .mockResolvedValueOnce(reply(200, { access_token: "new" }))
    .mockResolvedValueOnce(reply(200, { id: 1 }));
  expect(await api.getMe()).toEqual({ id: 1 });
  expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe("Bearer new");
});

it("keeps the session during an outage and ends it when the server rejects it", async () => {
  const ended = jest.fn();
  const stop = keepSessionAlive(ended);
  fetchMock.mockResolvedValueOnce(reply(503));
  expect(await renewAccess()).toBe("unavailable");
  expect(sessionStorage.getItem("auth_token")).toBe("old");
  expect(ended).not.toHaveBeenCalled();

  fetchMock.mockResolvedValueOnce(reply(401));
  expect(await renewAccess()).toBe("ended");
  expect(sessionStorage.getItem("auth_token")).toBeNull();
  expect(ended).toHaveBeenCalledTimes(1);
  stop();
});

it("renews on its own while the page stays open", async () => {
  jest.useFakeTimers();
  const stop = keepSessionAlive(jest.fn());
  fetchMock.mockResolvedValue(reply(200, { access_token: "new" }));
  await jest.advanceTimersByTimeAsync(61 * 60 * 1000);
  expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(5);
  expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(7);
  stop();
  jest.useRealTimers();
});

it("signs out every open tab", async () => {
  const ended = jest.fn();
  const stop = keepSessionAlive(ended);
  fetchMock.mockResolvedValue(reply(200));
  await endSession();
  expect(fetchMock).toHaveBeenCalledWith("/api/session", expect.objectContaining({ method: "DELETE" }));
  window.dispatchEvent(new StorageEvent("storage", { key: "opspecta_session_ended" }));
  expect(ended).toHaveBeenCalledTimes(2);
  stop();
});
