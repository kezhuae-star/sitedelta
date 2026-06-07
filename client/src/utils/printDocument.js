// src/utils/printDocument.js

// ─── CSS для строительных документов (наряд-допуск, инструктаж и т.д.) ──────
const CSS_GENERAL = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Times New Roman',serif;font-size:12pt;color:#000;background:white}
.document{width:210mm;min-height:297mm;padding:18mm 22mm;margin:0 auto;background:white;display:flex;flex-direction:column;gap:14px}
.doc-header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #000;padding-bottom:12px}
.org-name{font-size:13pt;font-weight:bold}.org-sub{font-size:10pt;color:#444;margin-top:3px}
.doc-title-block{text-align:center}
.doc-title{font-size:16pt;font-weight:bold;letter-spacing:1px;text-transform:uppercase}
.doc-subtitle{font-size:10pt;color:#444;margin-top:4px}
.doc-num-row{display:flex;gap:30px;font-size:11pt;background:#f5f5f5;padding:8px 12px;border-radius:4px;flex-wrap:wrap}
.doc-table{width:100%;border-collapse:collapse;font-size:11pt}
.doc-table td{padding:8px 10px;border:1px solid #ccc;vertical-align:top}
.lc{width:45%;background:#f9f9f9;font-weight:500;color:#333}
.section-title{font-size:11pt;font-weight:bold;border-left:3px solid #000;padding-left:8px;margin-top:4px}
.text-block{font-size:11pt;border:1px solid #ccc;padding:10px 12px;border-radius:4px;background:#fafafa;min-height:50px;line-height:1.6}
.conclusion-block{font-size:11pt;border:2px solid #000;padding:12px 16px;border-radius:4px;font-style:italic;background:#f9f9f9;line-height:1.6}
.signatures{margin-top:20px}
.sig-row{display:flex;gap:40px;margin-bottom:0}
.sig-item{flex:1}.sig-label{font-size:10pt;color:#555;margin-bottom:24px}
.sig-line{border-bottom:1px solid #000;height:1px;margin-bottom:6px}
.sig-date{font-size:10pt;color:#444}
.stamp-circle{width:80px;height:80px;border:2px dashed #999;border-radius:50%;margin-top:8px}
.doc-footer{margin-top:auto;padding-top:16px;border-top:1px solid #ccc;font-size:9pt;color:#666;text-align:center;font-style:italic}
.mt20{margin-top:20px}
@media print{@page{size:A4;margin:0}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.document{width:100%;padding:15mm 20mm}}
`

// ─── CSS для официальных форм КС-2 / КС-3 ───────────────────────────────────
const CSS_KS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Times New Roman',serif;font-size:10pt;color:#000;background:white}
.ks-page{width:210mm;min-height:297mm;padding:10mm 15mm 10mm 20mm;margin:0 auto;background:white}

/* ── Шапка ── */
.ks-top{display:flex;justify-content:flex-end;align-items:flex-start;margin-bottom:4pt}
.ks-top-text{font-size:8pt;text-align:right;line-height:1.5;margin-right:6pt}
.code-tbl{border-collapse:collapse;font-size:8pt}
.code-tbl td{border:1px solid #000;padding:1pt 5pt;white-space:nowrap}
.code-tbl .cv{text-align:right;min-width:55pt}

/* ── Реквизиты сторон ── */
.party-table{width:100%;border-collapse:collapse;font-size:9pt;margin-bottom:2pt}
.party-table .lbl{width:42%;vertical-align:bottom;padding:1pt 4pt 0 0;white-space:nowrap}
.party-table .val{border-bottom:1px solid #000;padding:0 4pt 1pt;vertical-align:bottom;line-height:1.6}
.party-hint{font-size:7pt;color:#555;text-align:center;padding-left:42%;margin-bottom:4pt}
.two-col{display:flex;gap:10pt;margin-bottom:2pt}
.two-col .left{flex:1}.two-col .right{flex:0 0 38%}

/* ── Договор ── */
.contract-block{display:flex;justify-content:flex-end;margin:4pt 0 2pt;font-size:9pt}
.contract-inner{}
.contract-row{display:flex;align-items:baseline;gap:4pt;justify-content:flex-end;margin-bottom:1pt}
.contract-lbl{white-space:nowrap}
.c-box{border:1px solid #000;padding:1pt 6pt;min-width:80pt;display:inline-block}

/* ── Таблица шапки документа ── */
.doc-info-tbl{width:100%;border-collapse:collapse;font-size:9pt;margin:6pt 0 4pt}
.doc-info-tbl td,.doc-info-tbl th{border:1px solid #000;padding:2pt 5pt;text-align:center;vertical-align:middle}
.doc-info-tbl .left-cell{text-align:left;width:55%}

/* ── Название документа ── */
.doc-name{text-align:center;margin:5pt 0 3pt}
.doc-name .main{font-size:14pt;font-weight:bold;letter-spacing:1px}
.doc-name .sub{font-size:11pt;font-weight:bold}

/* ── Подзаголовок ── */
.doc-desc{font-size:9pt;margin-bottom:5pt}

/* ── Таблица работ ── */
.works-tbl{width:100%;border-collapse:collapse;font-size:8.5pt}
.works-tbl th,.works-tbl td{border:1px solid #000;padding:2pt 4pt;vertical-align:middle}
.works-tbl th{text-align:center;background:#f0f0f0;font-weight:bold}
.tc{text-align:center}
.tr{text-align:right}
.works-tbl tfoot td{font-weight:bold;background:#f8f8f8}

/* ── Сумма прописью ── */
.amount-words{font-size:9pt;margin:5pt 0 10pt}
.amount-words .underline{text-decoration:underline}

/* ── Подписи ── */
.sig-block{margin-top:10pt;font-size:9pt}
.sig-title{font-weight:bold;margin-bottom:4pt}
.sig-row{display:flex;gap:16pt;margin-bottom:8pt}
.sig-cell{flex:1}
.sig-cell-label{font-size:8pt;color:#444;margin-bottom:14pt}
.sig-line{border-bottom:1px solid #000;margin-bottom:2pt}
.sig-hint{font-size:7pt;color:#555;text-align:center}

.mt4{margin-top:4pt}
@media print{@page{size:A4;margin:0}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.ks-page{width:100%;padding:10mm 15mm 10mm 20mm}}
`

// ═══════════════════════════════════════════════════════════════════
//  УТИЛИТЫ
// ═══════════════════════════════════════════════════════════════════

function fd(d) {
    if (!d) return '___________'
    return new Date(d).toLocaleDateString('ru-RU')
}

function fmt(n) {
    return Number(n || 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ─── Число прописью (рубли) ──────────────────────────────────────────────────
function numToWords(n) {
    if (n === 0) return 'ноль'
    const ones  = ['','один','два','три','четыре','пять','шесть','семь','восемь','девять']
    const onesF = ['','одна','две','три','четыре','пять','шесть','семь','восемь','девять']
    const teens = ['десять','одиннадцать','двенадцать','тринадцать','четырнадцать',
                   'пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать']
    const tns   = ['','десять','двадцать','тридцать','сорок','пятьдесят',
                   'шестьдесят','семьдесят','восемьдесят','девяносто']
    const hnds  = ['','сто','двести','триста','четыреста','пятьсот',
                   'шестьсот','семьсот','восемьсот','девятьсот']

    function group(num, fem) {
        let r = ''
        const h = Math.floor(num / 100), t = Math.floor((num % 100) / 10), o = num % 10
        if (h) r += hnds[h] + ' '
        if (t === 1) { r += teens[o] + ' ' }
        else { if (t) r += tns[t] + ' '; if (o) r += (fem ? onesF[o] : ones[o]) + ' ' }
        return r
    }

    function declM(n, f1, f2, f5) {
        const l = n % 100
        if (l >= 11 && l <= 19) return f5
        const lo = l % 10
        if (lo === 1) return f1
        if (lo >= 2 && lo <= 4) return f2
        return f5
    }

    let r = '', num = Math.abs(Math.floor(n))
    const bi = Math.floor(num / 1_000_000_000); num %= 1_000_000_000
    const mi = Math.floor(num / 1_000_000);     num %= 1_000_000
    const th = Math.floor(num / 1_000);         num %= 1_000

    if (bi) r += group(bi, false)  + declM(bi, 'миллиард ', 'миллиарда ', 'миллиардов ')
    if (mi) r += group(mi, false)  + declM(mi, 'миллион ', 'миллиона ', 'миллионов ')
    if (th) r += group(th, true)   + declM(th, 'тысяча ', 'тысячи ', 'тысяч ')
    if (num) r += group(num, false)
    return r.trim()
}

function rubles(n) {
    const v   = Math.round(Number(n || 0) * 100) / 100
    const rub = Math.floor(v)
    const kop = Math.round((v - rub) * 100)
    const w   = numToWords(rub)
    const W   = w.charAt(0).toUpperCase() + w.slice(1)
    return `${W} рублей ${kop.toString().padStart(2, '0')} копеек`
}

// ─── Строка шапки с реквизитами ──────────────────────────────────────────────
function partyRow(label, value, hint) {
    return `
    <tr>
        <td class="lbl">${label}</td>
        <td class="val">${value || ''}</td>
    </tr>
    <tr><td></td><td><div style="font-size:7pt;color:#555;text-align:center">${hint}</div></td></tr>`
}

// ─── Таблица кодов ОКУД ───────────────────────────────────────────────────────
function codeTable(formNum) {
    return `
    <table class="code-tbl">
        <tr><td colspan="2" style="text-align:center;font-weight:bold">Коды</td></tr>
        <tr><td>Форма по ОКУД</td><td class="cv">0${formNum}</td></tr>
        <tr><td>по ОКПО</td><td class="cv">&nbsp;</td></tr>
        <tr><td>&nbsp;</td><td class="cv">&nbsp;</td></tr>
        <tr><td>&nbsp;</td><td class="cv">&nbsp;</td></tr>
    </table>`
}

// ═══════════════════════════════════════════════════════════════════
//  КС-2 — Акт о приёмке выполненных работ
// ═══════════════════════════════════════════════════════════════════
function buildKs2(d) {
    const items    = d.items || []
    const subtotal = items.reduce((s, it) =>
        s + (parseFloat(it.unit_price) || 0) * (parseFloat(it.volume_fact) || 0), 0)
    const nds      = subtotal * 0.20
    const total    = subtotal + nds

    const rows = items.map((it, i) => {
        const rowTotal = (parseFloat(it.unit_price) || 0) * (parseFloat(it.volume_fact) || 0)
        return `<tr>
            <td class="tc">${i + 1}</td>
            <td class="tc">${i + 1}</td>
            <td>${it.work_name || '—'}</td>
            <td class="tc">${it.unit || 'шт'}</td>
            <td class="tr">${it.volume_fact ?? 0}</td>
            <td class="tr">${fmt(it.unit_price)}</td>
            <td class="tr">${fmt(rowTotal)}</td>
        </tr>`
    }).join('')

    const contractAmount = d.contract_amount
        ? `${fmt(d.contract_amount)} руб.`
        : `${fmt(total)} руб.`

    return `
    <div class="ks-page">

        <!-- ── Шапка ─────────────────────────────────────────────── -->
        <div class="ks-top">
            <div class="ks-top-text">
                Унифицированная форма № КС-2<br>
                Утверждена постановлением Госкомстата России<br>
                от 11.11.99 № 100
            </div>
            ${codeTable('322005')}
        </div>

        <!-- ── Реквизиты сторон ───────────────────────────────────── -->
        <table class="party-table">
            ${partyRow('Инвестор', '', 'организация, адрес, телефон, факс')}
            ${partyRow('Заказчик (Генподрядчик)', d.customer || '', 'организация, адрес, телефон, факс')}
            ${partyRow('Подрядчик (Субподрядчик)', d.contractor || '', 'организация, адрес, телефон, факс')}
            ${partyRow('Стройка', d.project_name || '', 'наименование, адрес')}
        </table>

        <!-- ── Объект + ОКВЭД ─────────────────────────────────────── -->
        <div class="two-col">
            <div class="left">
                <table class="party-table">
                    ${partyRow('Объект', d.project_name || '', 'наименование, адрес')}
                </table>
            </div>
            <div class="right">
                <table class="party-table">
                    ${partyRow('Вид деятельности по ОКВЭД', '', '')}
                </table>
            </div>
        </div>

        <!-- ── Договор ───────────────────────────────────────────── -->
        <div class="contract-block">
            <div class="contract-inner">
                <div class="contract-row">
                    <span class="contract-lbl">Договор подряда (контракт)</span>
                    <span>&nbsp;номер</span>
                    <span class="c-box">${d.contract_number || ''}</span>
                </div>
                <div class="contract-row">
                    <span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;дата</span>
                    <span class="c-box">${fd(d.contract_date)}</span>
                </div>
                <div class="contract-row">
                    <span class="contract-lbl">Вид операции</span>
                    <span class="c-box">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                </div>
            </div>
        </div>

        <!-- ── Таблица номера/даты/периода ───────────────────────── -->
        <table class="doc-info-tbl">
            <tr>
                <th rowspan="2" style="width:35%">Номер документа</th>
                <th rowspan="2" style="width:25%">Дата составления</th>
                <th colspan="2">Отчётный период</th>
            </tr>
            <tr>
                <th>с</th>
                <th>по</th>
            </tr>
            <tr>
                <td class="tc">${d.number || '—'}</td>
                <td class="tc">${fd(d.date)}</td>
                <td class="tc">${fd(d.period_start)}</td>
                <td class="tc">${fd(d.period_end)}</td>
            </tr>
        </table>

        <!-- ── Название ───────────────────────────────────────────── -->
        <div class="doc-name">
            <div class="main">АКТ</div>
            <div class="sub">О ПРИЁМКЕ ВЫПОЛНЕННЫХ РАБОТ</div>
        </div>

        <div class="doc-desc">
            Сметная (договорная) стоимость в соответствии с договором подряда (субподряда)
            <b>${contractAmount}</b>
        </div>

        <!-- ── Таблица работ ──────────────────────────────────────── -->
        <table class="works-tbl">
            <thead>
                <tr>
                    <th rowspan="2" style="width:28pt">Номер<br>п/п</th>
                    <th rowspan="2" style="width:30pt">Номер<br>по смете</th>
                    <th rowspan="2">Наименование работ</th>
                    <th rowspan="2" style="width:32pt">Единица<br>изме&shy;рения</th>
                    <th rowspan="2" style="width:38pt">Коли&shy;чество</th>
                    <th rowspan="2" style="width:60pt">Цена за единицу,<br>руб.</th>
                    <th rowspan="2" style="width:64pt">Стоимость,<br>руб.</th>
                </tr>
                <tr></tr>
                <tr>
                    <td class="tc">1</td><td class="tc">2</td><td class="tc">3</td>
                    <td class="tc">4</td><td class="tc">5</td><td class="tc">6</td><td class="tc">7</td>
                </tr>
            </thead>
            <tbody>
                ${rows || '<tr><td colspan="7" style="text-align:center;color:#999">Работы не указаны</td></tr>'}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="6" style="text-align:right;padding-right:8pt">Итого по расценкам</td>
                    <td class="tr">${fmt(subtotal)}</td>
                </tr>
                <tr>
                    <td colspan="6" style="text-align:right;padding-right:8pt">НДС (20%)</td>
                    <td class="tr">${fmt(nds)}</td>
                </tr>
                <tr>
                    <td colspan="6" style="text-align:right;padding-right:8pt;font-size:10pt">Всего по Акту</td>
                    <td class="tr" style="font-size:10pt">${fmt(total)}</td>
                </tr>
            </tfoot>
        </table>

        <!-- ── Сумма прописью ─────────────────────────────────────── -->
        <div class="amount-words">
            Сумма прописью по акту:&nbsp;
            <span class="underline"><b>${rubles(total)}</b></span>
        </div>

        <!-- ── Подписи ────────────────────────────────────────────── -->
        <div class="sig-block">
            <div class="sig-row">
                <div class="sig-cell">
                    <div class="sig-cell-label">Сдал</div>
                    <div style="display:flex;gap:12pt">
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">должность</div>
                        </div>
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">подпись</div>
                        </div>
                        <div style="flex:1.5">
                            <div class="sig-line"></div>
                            <div class="sig-hint">расшифровка подписи</div>
                        </div>
                    </div>
                </div>
                <div class="sig-cell">
                    <div class="sig-cell-label">Принял</div>
                    <div style="display:flex;gap:12pt">
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">должность</div>
                        </div>
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">подпись</div>
                        </div>
                        <div style="flex:1.5">
                            <div class="sig-line"></div>
                            <div class="sig-hint">расшифровка подписи</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

    </div>`
}

// ═══════════════════════════════════════════════════════════════════
//  КС-3 — Справка о стоимости выполненных работ и затрат
// ═══════════════════════════════════════════════════════════════════
function buildKs3(d) {
    const acts  = d.ks2_acts || []
    const total = Number(d.total_amount || 0)
    const nds   = total * 0.20
    const grand = total + nds

    const rows = acts.map((a, i) => {
        const amt = Number(a.total_amount || 0)
        return `<tr>
            <td class="tc">${i + 1}</td>
            <td>АКТ КС-2 № ${a.number} — выполненные работы<br>
                <span style="font-size:7.5pt;color:#555">${fd(a.date)}${a.contractor ? ' · ' + a.contractor : ''}</span>
            </td>
            <td class="tc"></td>
            <td class="tr">${fmt(amt)}</td>
            <td class="tr">${fmt(amt)}</td>
            <td class="tr">${fmt(amt)}</td>
        </tr>`
    }).join('')

    return `
    <div class="ks-page">

        <!-- ── Шапка ─────────────────────────────────────────────── -->
        <div class="ks-top">
            <div class="ks-top-text">
                Унифицированная форма № КС-3<br>
                Утверждена постановлением Госкомстата России<br>
                от 11.11.99 № 100
            </div>
            ${codeTable('322001')}
        </div>

        <!-- ── Реквизиты сторон ───────────────────────────────────── -->
        <table class="party-table">
            ${partyRow('Инвестор', '', 'организация, адрес, телефон, факс')}
            ${partyRow('Заказчик (Генподрядчик)', d.customer || '', 'организация, адрес, телефон, факс')}
            ${partyRow('Подрядчик (Субподрядчик)', d.contractor || '', 'организация, адрес, телефон, факс')}
            ${partyRow('Стройка', d.project_name || '', 'наименование, адрес')}
        </table>

        <!-- ── Вид деятельности ───────────────────────────────────── -->
        <table class="party-table">
            ${partyRow('Вид деятельности по ОКВЭД', '', '')}
        </table>

        <!-- ── Договор ───────────────────────────────────────────── -->
        <div class="contract-block">
            <div class="contract-inner">
                <div class="contract-row">
                    <span class="contract-lbl">Договор подряда (контракт)</span>
                    <span>&nbsp;номер</span>
                    <span class="c-box">${d.contract_number || ''}</span>
                </div>
                <div class="contract-row">
                    <span style="visibility:hidden">Договор подряда (контракт)</span>
                    <span>&nbsp;дата</span>
                    <span class="c-box">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                </div>
                <div class="contract-row">
                    <span class="contract-lbl">Вид операции</span>
                    <span class="c-box">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                </div>
            </div>
        </div>

        <!-- ── Таблица номера/даты/периода ───────────────────────── -->
        <table class="doc-info-tbl">
            <tr>
                <th rowspan="2" style="width:35%">Номер документа</th>
                <th rowspan="2" style="width:25%">Дата составления</th>
                <th colspan="2">Отчётный период</th>
            </tr>
            <tr>
                <th>с</th>
                <th>по</th>
            </tr>
            <tr>
                <td class="tc">${d.number || '—'}</td>
                <td class="tc">${fd(d.date)}</td>
                <td class="tc">${fd(d.period_start)}</td>
                <td class="tc">${fd(d.period_end)}</td>
            </tr>
        </table>

        <!-- ── Название ───────────────────────────────────────────── -->
        <div class="doc-name">
            <div class="main">СПРАВКА</div>
            <div class="sub">О СТОИМОСТИ ВЫПОЛНЕННЫХ РАБОТ И ЗАТРАТ</div>
        </div>

        <!-- ── Таблица работ ──────────────────────────────────────── -->
        <table class="works-tbl mt4">
            <thead>
                <tr>
                    <th rowspan="2" style="width:22pt">Номер по порядку</th>
                    <th rowspan="2">Наименование пусковых комплексов, объектов,<br>видов работ, оборудования, затрат</th>
                    <th rowspan="2" style="width:22pt">Код</th>
                    <th colspan="3">Стоимость выполненных работ и затрат, руб.</th>
                </tr>
                <tr>
                    <th style="width:62pt">с начала<br>проведения<br>работ</th>
                    <th style="width:55pt">с начала<br>года</th>
                    <th style="width:62pt">в том числе<br>за отчётный<br>период</th>
                </tr>
                <tr>
                    <td class="tc">1</td><td class="tc">2</td><td class="tc">3</td>
                    <td class="tc">4</td><td class="tc">5</td><td class="tc">6</td>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td></td>
                    <td>Всего работ и затрат, включаемых в стоимость работ</td>
                    <td class="tc">X</td>
                    <td class="tr">${fmt(total)}</td>
                    <td class="tr">${fmt(total)}</td>
                    <td class="tr">${fmt(total)}</td>
                </tr>
                <tr>
                    <td></td>
                    <td><b>в том числе:</b></td>
                    <td></td><td></td><td></td><td></td>
                </tr>
                ${rows || '<tr><td colspan="6" style="text-align:center;color:#999">Нет привязанных КС-2</td></tr>'}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="3" style="text-align:right;padding-right:8pt">Итого</td>
                    <td class="tr">${fmt(total)}</td>
                    <td class="tr">${fmt(total)}</td>
                    <td class="tr">${fmt(total)}</td>
                </tr>
                <tr>
                    <td colspan="3" style="text-align:right;padding-right:8pt">Сумма НДС (20%)</td>
                    <td class="tr">${fmt(nds)}</td>
                    <td class="tr">${fmt(nds)}</td>
                    <td class="tr">${fmt(nds)}</td>
                </tr>
                <tr>
                    <td colspan="3" style="text-align:right;padding-right:8pt">Всего с учётом НДС</td>
                    <td class="tr">${fmt(grand)}</td>
                    <td class="tr">${fmt(grand)}</td>
                    <td class="tr">${fmt(grand)}</td>
                </tr>
            </tfoot>
        </table>

        <!-- ── Подписи ────────────────────────────────────────────── -->
        <div class="sig-block" style="margin-top:14pt">
            <div class="sig-row">
                <div class="sig-cell">
                    <div class="sig-cell-label">Подрядчик</div>
                    <div style="display:flex;gap:10pt">
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">должность</div>
                        </div>
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">подпись</div>
                        </div>
                        <div style="flex:1.5">
                            <div class="sig-line"></div>
                            <div class="sig-hint">расшифровка подписи</div>
                        </div>
                    </div>
                </div>
                <div class="sig-cell">
                    <div class="sig-cell-label">Заказчик</div>
                    <div style="display:flex;gap:10pt">
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">должность</div>
                        </div>
                        <div style="flex:1">
                            <div class="sig-line"></div>
                            <div class="sig-hint">подпись</div>
                        </div>
                        <div style="flex:1.5">
                            <div class="sig-line"></div>
                            <div class="sig-hint">расшифровка подписи</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

    </div>`
}

// ═══════════════════════════════════════════════════════════════════
//  ОСТАЛЬНЫЕ ДОКУМЕНТЫ (наряд-допуск, инструктаж, контроль, скрытые работы)
// ═══════════════════════════════════════════════════════════════════

function orgHeader(title, subtitle) {
    return `
    <div class="doc-header">
        <div class="org-info">
            <div class="org-name">ООО «Дельта Сервис»</div>
            <div class="org-sub">Строительная организация</div>
        </div>
        <div class="doc-title-block">
            <div class="doc-title">${title}</div>
            <div class="doc-subtitle">${subtitle}</div>
        </div>
    </div>`
}

function buildPermit(d) {
    return orgHeader('НАРЯД-ДОПУСК', 'на производство работ повышенной опасности') + `
        <div class="doc-num-row">
            <span>№ <b>${d.number}</b></span>
            <span>Вид работ: <b>${d.type}</b></span>
            <span>Статус: <b>${d.status}</b></span>
        </div>
        <table class="doc-table">
            <tr><td class="lc">Строительный объект:</td><td>${d.project_name || '—'}</td></tr>
            <tr><td class="lc">Место производства работ:</td><td>${d.location || '—'}</td></tr>
            <tr><td class="lc">Ответственный производитель работ:</td><td><b>${d.responsible}</b></td></tr>
            <tr><td class="lc">Состав бригады:</td><td>${d.workers || '—'}</td></tr>
            <tr><td class="lc">Срок действия:</td><td>с <b>${fd(d.start_date)}</b> по <b>${fd(d.end_date)}</b></td></tr>
        </table>
        <div class="section-title">Содержание работ:</div>
        <div class="text-block">${d.work_description || '—'}</div>
        <div class="section-title">Меры безопасности при производстве работ:</div>
        <div class="text-block">${d.safety_measures || '—'}</div>
        <div class="signatures">
            <div class="sig-row">
                <div class="sig-item">
                    <div class="sig-label">Выдал наряд (ФИО, подпись):</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">Дата: _______________</div>
                </div>
                <div class="sig-item">
                    <div class="sig-label">Получил наряд (ФИО, подпись):</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">Дата: _______________</div>
                </div>
            </div>
            <div class="sig-row mt20">
                <div class="sig-item">
                    <div class="sig-label">Наряд закрыт (ФИО, подпись):</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">Дата закрытия: _______________</div>
                </div>
                <div class="sig-item">
                    <div class="sig-label">Ответственный за безопасность:</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">Дата: _______________</div>
                </div>
            </div>
        </div>
        <div class="doc-footer">Форма разработана в соответствии с требованиями охраны труда и промышленной безопасности</div>`
}

function buildBriefing(d) {
    return orgHeader('ЖУРНАЛ ИНСТРУКТАЖЕЙ', 'по охране труда и технике безопасности') + `
        <div class="doc-num-row">
            <span>Вид: <b>${d.type}</b></span>
            <span>Дата: <b>${fd(d.date)}</b></span>
            <span>Результат: <b>${d.result}</b></span>
        </div>
        <table class="doc-table">
            <tr><td class="lc">ФИО инструктируемого:</td><td><b>${d.employee}</b></td></tr>
            <tr><td class="lc">Должность:</td><td>${d.position || '—'}</td></tr>
            <tr><td class="lc">Инструктор (ФИО, должность):</td><td><b>${d.instructor}</b></td></tr>
            <tr><td class="lc">Объект:</td><td>${d.project_name || '—'}</td></tr>
            <tr><td class="lc">Тема инструктажа:</td><td>${d.topic || '—'}</td></tr>
            <tr><td class="lc">Результат проверки знаний:</td><td><b>${d.result}</b></td></tr>
        </table>
        ${d.notes ? '<div class="section-title">Примечания:</div><div class="text-block">' + d.notes + '</div>' : ''}
        <div class="signatures">
            <div class="sig-row">
                <div class="sig-item">
                    <div class="sig-label">Инструктор (подпись / расшифровка):</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">${d.instructor}</div>
                </div>
                <div class="sig-item">
                    <div class="sig-label">Инструктируемый (подпись / расшифровка):</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">${d.employee}</div>
                </div>
            </div>
        </div>
        <div class="doc-footer">Инструктаж проведён в соответствии с ГОСТ 12.0.004-2015</div>`
}

function buildControl(d) {
    const rc = d.result === 'Принят' ? '#16a34a' : d.result === 'Отклонён' ? '#dc2626' : '#ca8a04'
    return orgHeader('АКТ ВХОДНОГО КОНТРОЛЯ', 'строительных материалов и изделий') + `
        <div class="doc-num-row">
            <span>Дата поставки: <b>${fd(d.delivery_date)}</b></span>
            <span>Результат: <b style="color:${rc}">${d.result}</b></span>
        </div>
        <table class="doc-table">
            <tr><td class="lc">Наименование материала:</td><td><b>${d.material_name}</b></td></tr>
            <tr><td class="lc">Поставщик:</td><td>${d.supplier}</td></tr>
            <tr><td class="lc">Количество:</td><td><b>${d.quantity} ${d.unit}</b></td></tr>
            <tr><td class="lc">№ сертификата / паспорта качества:</td><td>${d.certificate_number || '—'}</td></tr>
            <tr><td class="lc">Строительный объект:</td><td>${d.project_name || '—'}</td></tr>
            <tr><td class="lc">Проверил:</td><td><b>${d.inspector}</b></td></tr>
            <tr><td class="lc">Результат проверки:</td><td><b style="color:${rc}">${d.result}</b></td></tr>
        </table>
        ${d.defects ? '<div class="section-title" style="color:#dc2626">Выявленные дефекты:</div><div class="text-block" style="border-color:#fca5a5;background:#fff5f5">' + d.defects + '</div>' : ''}
        ${d.notes ? '<div class="section-title">Примечания:</div><div class="text-block">' + d.notes + '</div>' : ''}
        <div class="signatures">
            <div class="sig-row">
                <div class="sig-item">
                    <div class="sig-label">Представитель поставщика:</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">ФИО, подпись, дата</div>
                </div>
                <div class="sig-item">
                    <div class="sig-label">Ответственный за входной контроль:</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">${d.inspector}</div>
                </div>
            </div>
        </div>
        <div class="doc-footer">Контроль проведён в соответствии с ГОСТ 24297-2013</div>`
}

function buildHidden(d) {
    return orgHeader('АКТ № ' + d.number, 'освидетельствования скрытых работ') + `
        <div class="doc-num-row">
            <span>Статус: <b>${d.status}</b></span>
            <span>Дата подписания: <b>${fd(d.sign_date)}</b></span>
        </div>
        <table class="doc-table">
            <tr><td class="lc">Объект строительства:</td><td>${d.project_name || '—'}</td></tr>
            <tr><td class="lc">Вид скрытых работ:</td><td><b>${d.work_type}</b></td></tr>
            <tr><td class="lc">Место производства работ:</td><td>${d.location || '—'}</td></tr>
            <tr><td class="lc">Исполнитель работ:</td><td><b>${d.executor}</b></td></tr>
            <tr><td class="lc">Представитель заказчика:</td><td>${d.customer_rep || '—'}</td></tr>
            <tr><td class="lc">Технический надзор:</td><td>${d.technical_supervisor || '—'}</td></tr>
            <tr><td class="lc">Период производства работ:</td><td>с <b>${fd(d.start_date)}</b> по <b>${fd(d.end_date)}</b></td></tr>
        </table>
        <div class="section-title">Описание выполненных работ:</div>
        <div class="text-block">${d.work_description || '—'}</div>
        <div class="section-title">Применённые материалы и изделия:</div>
        <div class="text-block">${d.materials_used || '—'}</div>
        <div class="conclusion-block">Работы выполнены в соответствии с проектной документацией, требованиями строительных норм и правил. Разрешается производство последующих работ.</div>
        <div class="signatures">
            <div class="sig-row">
                <div class="sig-item">
                    <div class="sig-label">Исполнитель работ:</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">${d.executor}</div>
                </div>
                <div class="sig-item">
                    <div class="sig-label">Представитель заказчика:</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">${d.customer_rep || '___________'}</div>
                </div>
            </div>
            <div class="sig-row mt20">
                <div class="sig-item">
                    <div class="sig-label">Технический надзор:</div>
                    <div class="sig-line"></div>
                    <div class="sig-date">${d.technical_supervisor || '___________'}</div>
                </div>
                <div class="sig-item">
                    <div class="sig-label">М.П.</div>
                    <div class="stamp-circle"></div>
                </div>
            </div>
        </div>
        <div class="doc-footer">Акт составлен в соответствии с РД 11-02-2006</div>`
}

// ═══════════════════════════════════════════════════════════════════
//  ЭКСПОРТ
// ═══════════════════════════════════════════════════════════════════

const builders = {
    permit:   buildPermit,
    briefing: buildBriefing,
    control:  buildControl,
    hidden:   buildHidden,
    ks2:      buildKs2,
    ks3:      buildKs3,
}

const titles = {
    permit:   d => 'Наряд-допуск № ' + d.number,
    briefing: d => 'Инструктаж — ' + d.employee,
    control:  d => 'Входной контроль — ' + d.material_name,
    hidden:   d => 'Акт скрытых работ № ' + d.number,
    ks2:      d => 'КС-2 № ' + d.number,
    ks3:      d => 'КС-3 № ' + d.number,
}

// КС-2 и КС-3 используют свой CSS и свою обёртку
const KS_TYPES = new Set(['ks2', 'ks3'])

export function printDocument(type, data) {
    const win = window.open('', '_blank', 'width=950,height=750')
    if (!win) { alert('Разрешите всплывающие окна в браузере'); return }

    const body  = builders[type] ? builders[type](data) : ''
    const title = titles[type]   ? titles[type](data)   : 'Документ'
    const css   = KS_TYPES.has(type) ? CSS_KS : CSS_GENERAL

    // Для КС обёртка уже внутри buildKs*, для остальных — .document
    const wrapper = KS_TYPES.has(type)
        ? body
        : `<div class="document">${body}</div>`

    win.document.write(`<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>${css}</style>
</head>
<body>
${wrapper}
<script>window.onload = function(){ window.print() }<\/script>
</body>
</html>`)
    win.document.close()
}
