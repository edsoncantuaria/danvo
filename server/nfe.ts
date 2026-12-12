import { XMLParser, XMLValidator } from "fast-xml-parser";
import { isValidChave, toCents } from "../shared/core.js";
import type { EventData, NoteData, NoteItem, NoteStatus, Party } from "../shared/core.js";

type Node = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: false,
  isArray: (name) => ["det", "dup", "vol", "detPag"].includes(name),
});

function asNode(v: unknown): Node {
  return v !== null && typeof v === "object" ? (v as Node) : {};
}
function text(v: unknown): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "object") return text(asNode(v)["#text"]);
  return String(v);
}
function child(node: Node, ...path: string[]): Node {
  let cur: Node = node;
  for (const p of path) cur = asNode(cur[p]);
  return cur;
}
function field(node: Node, ...path: string[]): string {
  let cur: unknown = node;
  for (const p of path) cur = asNode(cur)[p];
  return text(cur);
}
function deepFind(node: Node, key: string): Node | undefined {
  if (key in node) return asNode(node[key]);
  for (const v of Object.values(node)) {
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      const found = deepFind(v as Node, key);
      if (found) return found;
    }
  }
  return undefined;
}

export class NfeError extends Error {}

function parseXml(xml: string): Node {
  if (/<!DOCTYPE|<!ENTITY|<!\[CDATA\[[\s\S]*?<!ENTITY/i.test(xml)) {
    throw new NfeError("xml-entities");
  }
  if (xml.length > 5_000_000) throw new NfeError("xml-too-large");
  const valid = XMLValidator.validate(xml);
  if (valid !== true) throw new NfeError("xml-invalid");
  return asNode(parser.parse(xml));
}

function party(node: Node, addrKey: string): Party {
  const addr = child(node, addrKey);
  const street = [field(addr, "xLgr"), field(addr, "nro"), field(addr, "xBairro")]
    .filter(Boolean).join(", ");
  return {
    doc: field(node, "CNPJ") || field(node, "CPF") || field(node, "idEstrangeiro"),
    name: field(node, "xNome"),
    fantasy: field(node, "xFant"),
    ie: field(node, "IE"),
    address: street,
    city: field(addr, "xMun"),
    uf: field(addr, "UF"),
    cep: field(addr, "CEP"),
    phone: field(addr, "fone"),
    email: field(node, "email"),
  };
}

function firstTax(node: Node, group: string, valueKeys: string[]): number {
  const g = child(node, group);
  for (const sub of Object.values(g)) {
    const s = asNode(sub);
    for (const k of valueKeys) if (s[k] !== undefined) return toCents(text(s[k]));
  }
  return 0;
}
function taxRate(node: Node, group: string, key: string): number {
  const g = child(node, group);
  for (const sub of Object.values(g)) {
    const s = asNode(sub);
    if (s[key] !== undefined) return Number(text(s[key])) || 0;
  }
  return 0;
}

function statusFromCStat(cStat: string, hasProtocol: boolean): NoteStatus {
  if (["100", "150"].includes(cStat)) return "autorizada";
  if (["101", "151", "155"].includes(cStat)) return "cancelada";
  if (["110", "301", "302", "303"].includes(cStat)) return "denegada";
  return hasProtocol ? "aguardando" : "aguardando";
}

export function parseNote(xml: string): NoteData {
  const root = parseXml(xml);
  const infNFe = deepFind(root, "infNFe");
  if (!infNFe) throw new NfeError("not-nfe");
  const idAttr = text(infNFe["@_Id"]);
  const chave = idAttr.replace(/^NFe/i, "").replace(/\D/g, "");
  if (chave.length !== 44) throw new NfeError("chave-missing");
  const ide = child(infNFe, "ide");
  const total = child(infNFe, "total", "ICMSTot");
  const prot = deepFind(root, "infProt");
  const cStat = prot ? field(prot, "cStat") : "";
  const dets = Array.isArray(infNFe["det"]) ? (infNFe["det"] as unknown[]) : [infNFe["det"]].filter(Boolean);
  const items: NoteItem[] = dets.map((raw, i) => {
    const det = asNode(raw);
    const prod = child(det, "prod");
    const imposto = child(det, "imposto");
    return {
      n: Number(text(det["@_nItem"])) || i + 1,
      code: field(prod, "cProd"),
      description: field(prod, "xProd"),
      ncm: field(prod, "NCM"),
      cfop: field(prod, "CFOP"),
      unit: field(prod, "uCom"),
      qty: Number(field(prod, "qCom")) || 0,
      unitPriceCents: toCents(field(prod, "vUnCom")),
      totalCents: toCents(field(prod, "vProd")),
      discountCents: toCents(field(prod, "vDesc")),
      icmsCents: firstTax(imposto, "ICMS", ["vICMS"]),
      icmsRate: taxRate(imposto, "ICMS", "pICMS"),
      ipiCents: firstTax(imposto, "IPI", ["vIPI"]),
      pisCents: firstTax(imposto, "PIS", ["vPIS"]),
      cofinsCents: firstTax(imposto, "COFINS", ["vCOFINS"]),
    };
  });
  const cobr = child(infNFe, "cobr");
  const dupsRaw = Array.isArray(cobr["dup"]) ? (cobr["dup"] as unknown[]) : [cobr["dup"]].filter(Boolean);
  const transp = child(infNFe, "transp");
  const volRaw = transp["vol"];
  const vol = asNode(Array.isArray(volRaw) ? volRaw[0] : volRaw);
  const pag = child(infNFe, "pag");
  const detPagRaw = pag["detPag"];
  const detPag = asNode(Array.isArray(detPagRaw) ? detPagRaw[0] : detPagRaw);
  const infAdic = child(infNFe, "infAdic");
  return {
    chave,
    chaveValid: isValidChave(chave),
    numero: field(ide, "nNF"),
    serie: field(ide, "serie"),
    model: field(ide, "mod") || "55",
    nature: field(ide, "natOp"),
    issuedAt: field(ide, "dhEmi") || field(ide, "dEmi"),
    exitAt: field(ide, "dhSaiEnt") || field(ide, "dSaiEnt"),
    status: statusFromCStat(cStat, Boolean(prot)),
    protocol: prot ? field(prot, "nProt") : "",
    protocolAt: prot ? field(prot, "dhRecbto") : "",
    protocolReason: prot ? field(prot, "xMotivo") : "",
    emit: party(child(infNFe, "emit"), "enderEmit"),
    dest: party(child(infNFe, "dest"), "enderDest"),
    items,
    totals: {
      productsCents: toCents(field(total, "vProd")),
      icmsBaseCents: toCents(field(total, "vBC")),
      icmsCents: toCents(field(total, "vICMS")),
      ipiCents: toCents(field(total, "vIPI")),
      pisCents: toCents(field(total, "vPIS")),
      cofinsCents: toCents(field(total, "vCOFINS")),
      freightCents: toCents(field(total, "vFrete")),
      insuranceCents: toCents(field(total, "vSeg")),
      discountCents: toCents(field(total, "vDesc")),
      otherCents: toCents(field(total, "vOutro")),
      totalCents: toCents(field(total, "vNF")),
      taxCents: toCents(field(total, "vTotTrib")),
    },
    duplicates: dupsRaw.map((raw) => {
      const d = asNode(raw);
      return { n: field(d, "nDup"), due: field(d, "dVenc"), valueCents: toCents(field(d, "vDup")) };
    }),
    transport: {
      mode: field(transp, "modFrete"),
      carrier: field(transp, "transporta", "xNome"),
      carrierDoc: field(transp, "transporta", "CNPJ") || field(transp, "transporta", "CPF"),
      plate: field(transp, "veicTransp", "placa"),
      uf: field(transp, "veicTransp", "UF"),
      volumes: field(vol, "qVol"),
      grossKg: field(vol, "pesoB"),
      netKg: field(vol, "pesoL"),
    },
    payment: field(detPag, "tPag"),
    additionalInfo: field(infAdic, "infCpl"),
    taxInfo: field(infAdic, "infAdFisco"),
  };
}

const EVENT_NAMES: Record<string, string> = {
  "110110": "Carta de correção",
  "110111": "Cancelamento",
  "110112": "Cancelamento por substituição",
  "210200": "Confirmação da operação",
  "210210": "Ciência da operação",
  "210220": "Desconhecimento da operação",
  "210240": "Operação não realizada",
};

export function parseEvent(xml: string): EventData {
  const root = parseXml(xml);
  const infEvento = deepFind(root, "infEvento");
  if (!infEvento) throw new NfeError("not-event");
  const chave = field(infEvento, "chNFe").replace(/\D/g, "");
  if (chave.length !== 44) throw new NfeError("chave-missing");
  const type = field(infEvento, "tpEvento");
  const det = child(infEvento, "detEvento");
  const ret = deepFind(root, "infEventoRet") ?? deepFind(root, "retEvento");
  const retInf = ret ? (deepFind(ret, "infEvento") ?? ret) : undefined;
  return {
    chave,
    type,
    typeName: EVENT_NAMES[type] ?? `Evento ${type}`,
    protocol: retInf ? field(retInf, "nProt") : "",
    at: field(infEvento, "dhEvento"),
    reason: field(det, "xJust") || field(det, "descEvento"),
    correction: field(det, "xCorrecao"),
  };
}

export function detectKind(xml: string): "note" | "event" {
  if (/<infEvento[\s>]/.test(xml) && !/<infNFe[\s>]/.test(xml)) return "event";
  if (/<infNFe[\s>]/.test(xml)) return "note";
  throw new NfeError("not-nfe");
}
