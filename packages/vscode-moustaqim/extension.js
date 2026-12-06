// Moustaqim: Prayer Times for VS Code. Offline engine: https://moustaqim.com/heure-priere/
'use strict';
const vscode = require('vscode');
const mq = require('moustaqim');

const LABELS = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
let item, timer, lastNotified = '';

function cfg() { return vscode.workspace.getConfiguration('moustaqim'); }
function city() { const s = cfg().get('city'); return s ? mq.getCity(s) : null; }
function opts() { return { method: cfg().get('method'), asr: cfg().get('asr') }; }
function fmt(min) { const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`; }

function refresh() {
  const c = city();
  if (!c) {
    item.text = '$(clock) Set prayer city';
    item.command = 'moustaqim.setCity';
    item.tooltip = 'Moustaqim: choose your city';
    return;
  }
  const n = mq.nextPrayer(c, opts());
  item.text = `$(clock) ${LABELS[n.prayer]} ${n.time} · ${fmt(n.minutesLeft)}`;
  item.command = 'moustaqim.showTimes';
  const t = mq.getPrayerTimes(c, opts()).times;
  item.tooltip = new vscode.MarkdownString(
    `**${c.name}, ${c.country}**\n\n` +
    Object.keys(LABELS).map((k) => `${LABELS[k]}: ${t[k]}`).join('  \n') +
    `\n\n[Full timetable on Moustaqim](${c.url})`);
  if (cfg().get('notify') && n.minutesLeft === 0 && lastNotified !== n.prayer + n.time) {
    lastNotified = n.prayer + n.time;
    vscode.window.showInformationMessage(`It's time for ${LABELS[n.prayer]} (${n.time}) in ${c.name}.`);
  }
}

async function setCity() {
  const qp = vscode.window.createQuickPick();
  qp.placeholder = 'Type a city (14,788 cities)';
  qp.onDidChangeValue((v) => {
    qp.items = mq.searchCities(v, 15).map((c) => ({ label: c.name, description: c.country, slug: c.slug, cs: c.countrySlug }));
  });
  qp.onDidAccept(async () => {
    const sel = qp.selectedItems[0];
    if (sel) { await cfg().update('city', sel.slug, vscode.ConfigurationTarget.Global); refresh(); }
    qp.hide();
  });
  qp.show();
}

async function showTimes() {
  const c = city();
  if (!c) return setCity();
  const r = mq.getPrayerTimes(c, opts());
  const q = mq.getQibla(c);
  const h = mq.toHijri(new Date(), { lang: 'en' });
  const pick = await vscode.window.showQuickPick([
    ...Object.keys(LABELS).map((k) => ({ label: `${LABELS[k]}  ${r.times[k]}` })),
    { label: `Qibla ${q.bearing}° ${q.cardinal}` },
    { label: `${h.day} ${h.monthName} ${h.year} AH` },
    { label: '$(link-external) Monthly timetable on Moustaqim', url: c.url },
    { label: '$(gear) Change city', cmd: 'moustaqim.setCity' },
  ], { title: `${c.name}, ${c.country} · ${r.date}` });
  if (pick && pick.url) vscode.env.openExternal(vscode.Uri.parse(pick.url));
  if (pick && pick.cmd) vscode.commands.executeCommand(pick.cmd);
}

function activate(context) {
  item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  item.show();
  context.subscriptions.push(
    item,
    vscode.commands.registerCommand('moustaqim.setCity', setCity),
    vscode.commands.registerCommand('moustaqim.showTimes', showTimes),
    vscode.workspace.onDidChangeConfiguration((e) => { if (e.affectsConfiguration('moustaqim')) refresh(); }),
  );
  refresh();
  timer = setInterval(refresh, 30000);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });
}

function deactivate() {}
module.exports = { activate, deactivate };
