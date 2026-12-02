// Agenda de banho e tosa · funções compartilhadas entre as páginas
(function(){
"use strict";
var cfg = window.CONFIG || {};
var configurado = !!(cfg.SUPABASE_URL && cfg.SUPABASE_KEY && cfg.SUPABASE_URL.indexOf("COLE_AQUI") < 0 && cfg.SUPABASE_KEY.indexOf("COLE_AQUI") < 0);
var sb = null;
if (configurado && window.supabase) {
  sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
}

var DIAS = ["dom","seg","ter","qua","qui","sex","sab"];
var WD = ["dom","seg","ter","qua","qui","sex","sáb"];
var WDL = ["domingo","segunda","terça","quarta","quinta","sexta","sábado"];
var PORTES = [
  { id: "P", nome: "Pequeno", kg: "até 10 kg", dot: 12 },
  { id: "M", nome: "Médio", kg: "10 a 25 kg", dot: 18 },
  { id: "G", nome: "Grande", kg: "acima de 25 kg", dot: 24 }
];
var STATUS = { agendado: "Agendado", chegou: "Chegou", no_banho: "No banho", pronto: "Pronto", entregue: "Entregue", faltou: "Não veio", cancelado: "Cancelado" };

function pad(n){ return String(n).padStart(2, "0"); }
function hm(m){ return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
function hLabel(m){ var h = Math.floor(m / 60), mi = m % 60; return mi ? h + "h" + pad(mi) : h + "h"; }
function durText(m){ var h = Math.floor(m / 60), mi = m % 60; if (!h) return mi + " min"; return mi ? h + "h" + pad(mi) : h + "h"; }
function money(v){ var n = Number(v); return "R$ " + (n % 1 ? n.toFixed(2).replace(".", ",") : n.toLocaleString("pt-BR")); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function digits(s){ return String(s || "").replace(/\D/g, ""); }
function fmtPhone(s){ var d = digits(s); if (d.length < 10) return s || ""; var a = d.slice(0, 2), b = d.length >= 11 ? d.slice(2, 7) : d.slice(2, 6), c = d.slice(-4); return "(" + a + ") " + b + "-" + c; }
function maskPhone(v){ var d = digits(v).slice(0, 11); if (d.length <= 2) return d; return "(" + d.slice(0, 2) + ") " + (d.length > 7 ? d.slice(2, d.length - 4) + "-" + d.slice(-4) : d.slice(2)); }
function first(s){ return (String(s || "").trim().split(/\s+/)[0]) || ""; }
function cap1(s){ return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function art(sx){ return sx === "F" ? "a" : "o"; }
function de(sx){ return sx === "F" ? "da" : "do"; }
function g(sx, m, f){ return sx === "F" ? f : m; }

// Datas como texto "AAAA-MM-DD"; hoje e agora sempre no horário de Itaboraí
function fromKey(k){ var p = k.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function dkey(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function addDays(k, n){ var d = fromKey(k); d.setDate(d.getDate() + n); return dkey(d); }
function partsSP(){
  var f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  var o = {}; f.formatToParts(new Date()).forEach(function(p){ o[p.type] = p.value; });
  return { key: o.year + "-" + o.month + "-" + o.day, min: Number(o.hour) * 60 + Number(o.minute) };
}
function hojeKey(){ return partsSP().key; }
function agoraMin(){ return partsSP().min; }
function diasEntre(a, b){ return Math.round((fromKey(b) - fromKey(a)) / 864e5); }
function minutos(t){ var p = String(t).split(":"); return Number(p[0]) * 60 + Number(p[1]); }
function intervalos(horarios, k){
  var lista = (horarios || {})[DIAS[fromKey(k).getDay()]] || [];
  return lista.map(function(s){ var p = String(s).split("-"); return [minutos(p[0]), minutos(p[1])]; });
}
function abre(horarios, k){ return intervalos(horarios, k).length > 0; }
function fechaDia(horarios, k){ var iv = intervalos(horarios, k); return iv.length ? iv[iv.length - 1][1] : null; }
function diasAbertos(horarios, n, limite, antecedencia){
  var out = [], k = hojeKey(), hoje = k, agora = agoraMin(), max = limite == null ? 60 : limite;
  for (var i = 0; i <= max && out.length < n; i++) {
    var iv = intervalos(horarios, k);
    if (iv.length && !(k === hoje && agora + (antecedencia || 0) > iv[iv.length - 1][1] - 30)) out.push(k);
    k = addDays(k, 1);
  }
  return out;
}
function proximoAberto(horarios, k){ for (var i = 1; i <= 14; i++) { var n = addDays(k, i); if (abre(horarios, n)) return n; } return null; }
function diaCurto(k){ var h = hojeKey(); var d = fromKey(k); return { rel: k === h ? "Hoje" : k === addDays(h, 1) ? "Amanhã" : WD[d.getDay()], data: pad(d.getDate()) + "/" + pad(d.getMonth() + 1) }; }
function diaLongo(k){ var d = fromKey(k), c = diaCurto(k), base = WDL[d.getDay()] + ", " + c.data, h = hojeKey(); if (k === h) return "hoje, " + base; if (k === addDays(h, 1)) return "amanhã, " + base; return base; }
function horariosTexto(horarios){
  var ordem = ["seg","ter","qua","qui","sex","sab","dom"], nomes = { seg: "Seg", ter: "Ter", qua: "Qua", qui: "Qui", sex: "Sex", sab: "Sáb", dom: "Dom" }, grupos = [];
  ordem.forEach(function(d){
    var t = ((horarios || {})[d] || []).map(function(s){ return s.replace(/:00/g, "h").replace(/:(\d\d)/g, "h$1").replace("-", "–"); }).join(" e ");
    if (!t) return;
    var ult = grupos[grupos.length - 1];
    if (ult && ult.t === t && ordem.indexOf(ult.fim) === ordem.indexOf(d) - 1) ult.fim = d; else grupos.push({ ini: d, fim: d, t: t });
  });
  return grupos.map(function(gp){ return (gp.ini === gp.fim ? nomes[gp.ini] : nomes[gp.ini] + " a " + nomes[gp.fim].toLowerCase()) + " " + gp.t; }).join(" · ");
}

function precoPorte(s, porte){ return Number(porte === "P" ? s.preco_p : porte === "M" ? s.preco_m : s.preco_g); }
function duracaoPorte(s, porte){ return Number(porte === "P" ? s.duracao_p : porte === "M" ? s.duracao_m : s.duracao_g); }
function nomeServico(a){ return a.servico_nome + ((a.adicionais_nomes || a.adicionais || []).length ? " + " + (a.adicionais_nomes || a.adicionais).map(function(x){ return x.toLowerCase(); }).join(" + ") : ""); }

function origem(){ return location.origin; }
function linkAgendar(slug){ return origem() + "/" + slug; }
function linkCancelar(token){ return origem() + "/cancelar?t=" + token; }
function waLink(phone, text){ var d = digits(phone); return (d.length >= 10 ? "https://wa.me/55" + d : "https://wa.me/") + "?text=" + encodeURIComponent(text); }

// Mensagens prontas para o WhatsApp
function msgLembrete(a, loja){
  var pet = a.pet || {}, tutor = a.tutor || {};
  var t = "Oi, " + first(tutor.nome) + "! Aqui é do " + loja.nome + ". Lembrete: " + diaLongo(a.data) + ", às " + hLabel(a.inicio) + ", " + art(pet.sexo) + " " + pet.nome + " tem " + nomeServico(a).toLowerCase() + ".";
  if (a.busca) t += " Vamos buscar " + art(pet.sexo) + " " + pet.nome + " no endereço combinado.";
  t += " Pode confirmar respondendo SIM?";
  if (a.token) t += " Se precisar cancelar: " + linkCancelar(a.token);
  return t;
}
function msgPronto(a, loja){
  var pet = a.pet || {}, tutor = a.tutor || {};
  var base = "Oi, " + first(tutor.nome) + "! " + cap1(art(pet.sexo)) + " " + pet.nome + " já está " + g(pet.sexo, "pronto", "pronta") + " e " + g(pet.sexo, "cheiroso", "cheirosa") + ".";
  if (a.busca) return base + " Já estamos saindo para levar " + art(pet.sexo) + " " + pet.nome + " para casa.";
  var f = fechaDia(loja.horarios, a.data);
  return base + (f ? " Pode vir buscar até as " + hLabel(f) + "." : "");
}
function msgRetorno(r, loja){
  return "Oi, " + first(r.tutor_nome) + "! Já faz " + r.dias + " dias do último banho " + de(r.sexo) + " " + r.pet_nome + ". Quer garantir um horário esta semana? É só escolher aqui: " + linkAgendar(loja.slug);
}

function erroTexto(e){
  if (!e) return "Algo deu errado. Tente de novo.";
  var m = e.message || String(e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão com a internet. Confira e tente de novo.";
  if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/schema cache|does not exist|PGRST20[25]/i.test(m) || /PGRST20[25]|42P01|42883/.test(e.code || "")) return "O banco de dados ainda não foi criado. Rode o arquivo COLE-ESTE.sql no Supabase.";
  if (/JWT|token/i.test(m) && /expired/i.test(m)) return "Sua sessão expirou. Entre de novo.";
  return m;
}

function lembrar(k, v){ try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

var ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>';
var ICON_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function toast(t){
  var el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status"); el.hidden = true; document.body.appendChild(el); }
  el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function(){ el.hidden = true; }, 2600);
}
function copiar(texto, elSelecionar){
  function fallback(){
    if (elSelecionar) { var r = document.createRange(); r.selectNodeContents(elSelecionar); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
    toast("Texto selecionado. Copie com Ctrl+C ou segurando o dedo.");
  }
  try { navigator.clipboard.writeText(texto).then(function(){ toast("Copiado"); }, fallback); } catch (e) { fallback(); }
}
function naoConfigurado(el){
  el.innerHTML = '<div class="center"><h1>Falta configurar o site</h1><p class="muted">Abra o arquivo <b>config.js</b> e cole a Project URL e a publishable key do Supabase.</p></div>';
}

window.PET = {
  cfg: cfg, sb: sb, configurado: configurado,
  DIAS: DIAS, PORTES: PORTES, STATUS: STATUS,
  pad: pad, hm: hm, hLabel: hLabel, durText: durText, money: money, esc: esc, digits: digits, fmtPhone: fmtPhone, maskPhone: maskPhone,
  first: first, cap1: cap1, art: art, de: de, g: g,
  fromKey: fromKey, dkey: dkey, addDays: addDays, hojeKey: hojeKey, agoraMin: agoraMin, diasEntre: diasEntre,
  intervalos: intervalos, abre: abre, fechaDia: fechaDia, diasAbertos: diasAbertos, proximoAberto: proximoAberto,
  diaCurto: diaCurto, diaLongo: diaLongo, horariosTexto: horariosTexto,
  precoPorte: precoPorte, duracaoPorte: duracaoPorte, nomeServico: nomeServico,
  linkAgendar: linkAgendar, linkCancelar: linkCancelar, waLink: waLink,
  msgLembrete: msgLembrete, msgPronto: msgPronto, msgRetorno: msgRetorno,
  erroTexto: erroTexto, lembrar: lembrar, toast: toast, copiar: copiar, naoConfigurado: naoConfigurado,
  ICON_WA: ICON_WA, ICON_OK: ICON_OK
};
})();
