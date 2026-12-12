// Gera XMLs de NF-e fictícios, estruturalmente reais, com chave e DV corretos.
// Dados inventados e rotulados como fictícios dentro do próprio XML.
import { mkdirSync, writeFileSync } from "node:fs";

function dv(first43) {
  let sum = 0; let w = 2;
  for (let i = first43.length - 1; i >= 0; i -= 1) { sum += Number(first43[i]) * w; w = w === 9 ? 2 : w + 1; }
  const r = sum % 11;
  return r === 0 || r === 1 ? 0 : 11 - r;
}
function chave({ uf = "35", aamm = "2612", cnpj, mod = "55", serie = "001", numero, tpEmis = "1", cNF }) {
  const base = `${uf}${aamm}${cnpj}${mod}${serie}${String(numero).padStart(9, "0")}${tpEmis}${cNF}`;
  return base + dv(base);
}
const brl = (n) => n.toFixed(2);

function itemXml(item, i) {
  const icms = item.total * 0.18;
  const pis = item.total * 0.0165;
  const cofins = item.total * 0.076;
  const ipi = item.ipiRate ? item.total * item.ipiRate : 0;
  return `    <det nItem="${i + 1}">
      <prod>
        <cProd>${item.code}</cProd><cEAN>SEM GTIN</cEAN><xProd>${item.desc}</xProd>
        <NCM>${item.ncm}</NCM><CFOP>${item.cfop}</CFOP><uCom>${item.unit}</uCom>
        <qCom>${item.qty.toFixed(4)}</qCom><vUnCom>${brl(item.unitPrice)}</vUnCom>
        <vProd>${brl(item.total)}</vProd><cEANTrib>SEM GTIN</cEANTrib><uTrib>${item.unit}</uTrib>
        <qTrib>${item.qty.toFixed(4)}</qTrib><vUnTrib>${brl(item.unitPrice)}</vUnTrib><indTot>1</indTot>
      </prod>
      <imposto>
        <vTotTrib>${brl(icms + pis + cofins + ipi)}</vTotTrib>
        <ICMS><ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>${brl(item.total)}</vBC><pICMS>18.00</pICMS><vICMS>${brl(icms)}</vICMS></ICMS00></ICMS>
        <IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><vBC>${brl(item.total)}</vBC><pIPI>${brl((item.ipiRate ?? 0) * 100)}</pIPI><vIPI>${brl(ipi)}</vIPI></IPITrib></IPI>
        <PIS><PISAliq><CST>01</CST><vBC>${brl(item.total)}</vBC><pPIS>1.65</pPIS><vPIS>${brl(pis)}</vPIS></PISAliq></PIS>
        <COFINS><COFINSAliq><CST>01</CST><vBC>${brl(item.total)}</vBC><pCOFINS>7.60</pCOFINS><vCOFINS>${brl(cofins)}</vCOFINS></COFINSAliq></COFINS>
      </imposto>
    </det>`;
}

function noteXml({ numero, cNF, issued, emit, dest, items, freight = 0, discount = 0, protocol, cStat = "100", motivo = "Autorizado o uso da NF-e", duplicates = [] }) {
  const ch = chave({ cnpj: emit.cnpj, numero, cNF });
  const vProd = items.reduce((s, i) => s + i.total, 0);
  const vICMS = vProd * 0.18;
  const vIPI = items.reduce((s, i) => s + (i.ipiRate ? i.total * i.ipiRate : 0), 0);
  const vPIS = vProd * 0.0165;
  const vCOFINS = vProd * 0.076;
  const vNF = vProd + freight + vIPI - discount;
  const dupXml = duplicates.map((d, i) => `<dup><nDup>${String(i + 1).padStart(3, "0")}</nDup><dVenc>${d.due}</dVenc><vDup>${brl(d.value)}</vDup></dup>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe xmlns="http://www.portalfiscal.inf.br/nfe">
    <infNFe Id="NFe${ch}" versao="4.00">
      <ide>
        <cUF>35</cUF><cNF>${cNF}</cNF><natOp>Venda de mercadoria</natOp><mod>55</mod><serie>1</serie>
        <nNF>${numero}</nNF><dhEmi>${issued}</dhEmi><dhSaiEnt>${issued}</dhSaiEnt><tpNF>1</tpNF>
        <idDest>1</idDest><cMunFG>3550308</cMunFG><tpImp>1</tpImp><tpEmis>1</tpEmis>
        <cDV>${ch[43]}</cDV><tpAmb>2</tpAmb><finNFe>1</finNFe><indFinal>0</indFinal><indPres>1</indPres>
        <procEmi>0</procEmi><verProc>kevlo-fixture-1.0</verProc>
      </ide>
      <emit>
        <CNPJ>${emit.cnpj}</CNPJ><xNome>${emit.name}</xNome><xFant>${emit.fantasy}</xFant>
        <enderEmit><xLgr>${emit.street}</xLgr><nro>${emit.number}</nro><xBairro>${emit.district}</xBairro>
        <cMun>3550308</cMun><xMun>São Paulo</xMun><UF>SP</UF><CEP>01001000</CEP><cPais>1058</cPais><xPais>Brasil</xPais><fone>1133334444</fone></enderEmit>
        <IE>110042490114</IE><CRT>3</CRT>
      </emit>
      <dest>
        <CNPJ>${dest.cnpj}</CNPJ><xNome>${dest.name}</xNome>
        <enderDest><xLgr>${dest.street}</xLgr><nro>${dest.number}</nro><xBairro>${dest.district}</xBairro>
        <cMun>3550308</cMun><xMun>São Paulo</xMun><UF>SP</UF><CEP>04538133</CEP><cPais>1058</cPais><xPais>Brasil</xPais></enderDest>
        <indIEDest>1</indIEDest><IE>123456789110</IE><email>contato@exemplo-ficticio.com.br</email>
      </dest>
${items.map(itemXml).join("\n")}
      <total><ICMSTot>
        <vBC>${brl(vProd)}</vBC><vICMS>${brl(vICMS)}</vICMS><vICMSDeson>0.00</vICMSDeson>
        <vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet>
        <vProd>${brl(vProd)}</vProd><vFrete>${brl(freight)}</vFrete><vSeg>0.00</vSeg><vDesc>${brl(discount)}</vDesc>
        <vII>0.00</vII><vIPI>${brl(vIPI)}</vIPI><vIPIDevol>0.00</vIPIDevol>
        <vPIS>${brl(vPIS)}</vPIS><vCOFINS>${brl(vCOFINS)}</vCOFINS><vOutro>0.00</vOutro>
        <vNF>${brl(vNF)}</vNF><vTotTrib>${brl(vICMS + vIPI + vPIS + vCOFINS)}</vTotTrib>
      </ICMSTot></total>
      <transp><modFrete>0</modFrete>
        <transporta><CNPJ>11222333000181</CNPJ><xNome>Transportes Exemplo Fictício LTDA</xNome><IE>110042490114</IE></transporta>
        <veicTransp><placa>ABC1D23</placa><UF>SP</UF></veicTransp>
        <vol><qVol>${items.length}</qVol><esp>CAIXA</esp><pesoL>42.500</pesoL><pesoB>45.000</pesoB></vol>
      </transp>
      <cobr><fat><nFat>${numero}</nFat><vOrig>${brl(vNF)}</vOrig><vLiq>${brl(vNF)}</vLiq></fat>${dupXml}</cobr>
      <pag><detPag><indPag>1</indPag><tPag>15</tPag><vPag>${brl(vNF)}</vPag></detPag></pag>
      <infAdic><infCpl>Documento fictício gerado para testes do Kevlo. Sem valor fiscal.</infCpl></infAdic>
    </infNFe>
  </NFe>
  <protNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
    <infProt><tpAmb>2</tpAmb><verAplic>SVRS20261201</verAplic><chNFe>${ch}</chNFe>
    <dhRecbto>${issued}</dhRecbto><nProt>${protocol}</nProt><digVal>Zm9vYmFyZmljdGljaW8=</digVal>
    <cStat>${cStat}</cStat><xMotivo>${motivo}</xMotivo></infProt>
  </protNFe>
</nfeProc>
`;
  return { xml, chave: ch, vNF };
}

const emitA = { cnpj: "11222333000181", name: "Distribuidora Horizonte Fictícia LTDA", fantasy: "Horizonte", street: "Rua das Palmeiras", number: "1200", district: "Centro" };
const destA = { cnpj: "44555666000199", name: "Mercado Central Exemplo ME", street: "Av. Paulista", number: "900", district: "Bela Vista" };
const emitB = { cnpj: "77888999000122", name: "Papelaria Vetor Fictícia EIRELI", fantasy: "Vetor", street: "Rua do Comércio", number: "45", district: "Sé" };

mkdirSync("test/fixtures", { recursive: true });

const nota1 = noteXml({
  numero: 1042, cNF: "38120457", issued: "2026-12-08T10:24:00-03:00", emit: emitA, dest: destA,
  freight: 180, discount: 50, protocol: "135261200104201",
  items: [
    { code: "SKU-001", desc: "Caixa organizadora 30L tampa violeta", ncm: "39249000", cfop: "5102", unit: "UN", qty: 40, unitPrice: 32.5, total: 1300, ipiRate: 0.05 },
    { code: "SKU-002", desc: "Etiqueta adesiva rolo 1000 un", ncm: "48211000", cfop: "5102", unit: "CX", qty: 12, unitPrice: 48.9, total: 586.8 },
    { code: "SKU-003", desc: "Fita de arquear 12mm rolo 1000m", ncm: "39202019", cfop: "5101", unit: "UN", qty: 8, unitPrice: 74.25, total: 594 },
  ],
  duplicates: [{ due: "2027-01-07", value: 1337.9 }, { due: "2027-02-06", value: 1337.9 }],
});
writeFileSync("test/fixtures/nfe-1042.xml", nota1.xml);

const nota2 = noteXml({
  numero: 87, cNF: "90217463", issued: "2026-12-09T15:02:00-03:00", emit: emitB, dest: destA,
  freight: 60, protocol: "135261200000871",
  items: [
    { code: "PAP-110", desc: "Papel sulfite A4 75g resma 500 folhas", ncm: "48025610", cfop: "5102", unit: "CX", qty: 20, unitPrice: 118.4, total: 2368 },
    { code: "PAP-204", desc: "Caneta esferográfica azul caixa 50 un", ncm: "96081000", cfop: "5102", unit: "CX", qty: 6, unitPrice: 42, total: 252 },
  ],
  duplicates: [{ due: "2027-01-08", value: 2680 }],
});
writeFileSync("test/fixtures/nfe-87.xml", nota2.xml);

const evento = `<?xml version="1.0" encoding="UTF-8"?>
<procEventoNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
  <evento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
    <infEvento Id="ID110111${nota2.chave}01">
      <cOrgao>35</cOrgao><tpAmb>2</tpAmb><CNPJ>${emitB.cnpj}</CNPJ><chNFe>${nota2.chave}</chNFe>
      <dhEvento>2026-12-10T09:12:00-03:00</dhEvento><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento>
      <verEvento>1.00</verEvento>
      <detEvento versao="1.00"><descEvento>Cancelamento</descEvento><nProt>135261200000871</nProt>
      <xJust>Erro de digitação nos valores da nota fictícia de teste.</xJust></detEvento>
    </infEvento>
  </evento>
  <retEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
    <infEvento><tpAmb>2</tpAmb><verAplic>SVRS20261201</verAplic><cOrgao>35</cOrgao>
    <cStat>135</cStat><xMotivo>Evento registrado e vinculado a NF-e</xMotivo><chNFe>${nota2.chave}</chNFe>
    <tpEvento>110111</tpEvento><dhRegEvento>2026-12-10T09:12:05-03:00</dhRegEvento>
    <nProt>135261200000872</nProt></infEvento>
  </retEvento>
</procEventoNFe>
`;
writeFileSync("test/fixtures/evento-cancelamento-87.xml", evento);

const cce = evento
  .replaceAll("110111", "110110")
  .replace("<descEvento>Cancelamento</descEvento><nProt>135261200000871</nProt>\n      <xJust>Erro de digitação nos valores da nota fictícia de teste.</xJust>",
    "<descEvento>Carta de Correção</descEvento><xCorrecao>Onde se lê Rua do Comércio 45, leia-se Rua do Comércio 54.</xCorrecao><xCondUso>A Carta de Correção é disciplinada pelo art. 7º.</xCondUso>");
writeFileSync("test/fixtures/evento-cce-87.xml", cce);

process.stdout.write(`fixtures: nota1 ${nota1.chave} vNF ${nota1.vNF.toFixed(2)} · nota2 ${nota2.chave} vNF ${nota2.vNF.toFixed(2)}\n`);
