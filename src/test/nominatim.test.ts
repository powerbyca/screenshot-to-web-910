import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCep, searchCep } from "@/lib/nominatim";

const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => body }) as Response;

describe("busca por CEP", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reconhece CEP de 8 dígitos e ignora endereços comuns", () => {
    expect(parseCep("76385-385")).toBe("76385385");
    expect(parseCep(" 76385385 ")).toBe("76385385");
    expect(parseCep("Rua 12, 345")).toBeNull();
    expect(parseCep("7638-538")).toBeNull();
  });

  it("usa a BrasilAPI primeiro e não chama o Nominatim quando há coordenadas", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      json({ street: "Rua A", neighborhood: "Centro", city: "Goianésia", state: "GO", location: { coordinates: { latitude: "-15.31", longitude: "-49.11" } } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const r = await searchCep("76385385");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("https://brasilapi.com.br/api/cep/v2/76385385");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ lat: -15.31, lon: -49.11, postcode: "76385-385", source: "correios" });
  });

  it("cai para o Nominatim somente quando a BrasilAPI não devolve coordenadas", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.includes("brasilapi")
        ? json({ street: "Rua A", city: "Goianésia", state: "GO", location: { coordinates: {} } })
        : json([{ display_name: "Rua A, Goianésia", lat: "-15.3", lon: "-49.1", address: {} }]),
    );
    vi.stubGlobal("fetch", fetchMock);
    const r = await searchCep("76385385");
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("nominatim.openstreetmap.org");
    expect(r[0]).toMatchObject({ lat: -15.3, lon: -49.1, postcode: "76385-385", source: "osm" });
  });

  it("com a BrasilAPI fora do ar, usa o endereço do ViaCEP e nunca busca o número do CEP como texto livre", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("brasilapi")) return json({}, false);
      if (url.includes("viacep")) return json({ logradouro: "Rua 3", bairro: "Vila Nova Aurora III", localidade: "Goianésia", uf: "GO" });
      return json([{ display_name: "Goianésia", lat: "-15.32", lon: "-49.12", address: {} }]);
    });
    vi.stubGlobal("fetch", fetchMock);
    const r = await searchCep("76385385");
    const geocoded = decodeURIComponent(String(fetchMock.mock.calls[2]?.[0]));
    expect(geocoded).toContain("Goianésia");
    expect(geocoded).not.toContain("76385");
    expect(r[0]).toMatchObject({ city: "Goianésia", postcode: "76385-385", source: "osm", lat: -15.32 });
  });

  it("CEP inexistente devolve lista vazia", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("viacep") ? json({ erro: "true" }) : json({}, false))));
    expect(await searchCep("00000000")).toEqual([]);
  });
});
