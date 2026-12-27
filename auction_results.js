/* 歷年競拍結果明細專欄：讀取 ./auction_results.json，兩個頁面共用。
 * 用法：initAuctionResults(document.getElementById('auction-results'), { title, diffLabel, note })
 */
(function () {
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n, d) => (typeof n === 'number' && isFinite(n)) ? n.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: d == null ? 2 : d }) : '—';
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('zh-TW');

  const SORTS = {
    open_desc: ['最新開標', (a, b) => b.open_date.localeCompare(a.open_date)],
    open_asc: ['最早開標', (a, b) => a.open_date.localeCompare(b.open_date)],
    diff_desc: ['價差由高到低', (a, b) => (b.diff_pct ?? -Infinity) - (a.diff_pct ?? -Infinity)],
    diff_asc: ['價差由低到高', (a, b) => (a.diff_pct ?? Infinity) - (b.diff_pct ?? Infinity)],
    multiple_desc: ['投標倍數由高到低', (a, b) => (b.bid_multiple ?? -1) - (a.bid_multiple ?? -1)],
  };

  window.initAuctionResults = async function (root, opts) {
    if (!root) return;
    const o = Object.assign({ title: '歷年競拍結果明細', diffLabel: '撥券日收盤相對最低得標價（含費）', note: '' }, opts || {});
    let data;
    try {
      const res = await fetch('./auction_results.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (e) {
      root.innerHTML = '';
      return;
    }
    const records = data.records || [];
    const years = data.years || [];
    if (!records.length || !years.length) { root.innerHTML = ''; return; }
    const state = { year: years[0], q: '', sort: 'open_desc', size: 10 };

    root.innerHTML = `
      <section class="bg-white rounded-2xl border border-slate-200/90 shadow-sm mt-8 p-5">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900">${esc(o.title)}</h2>
            <div class="text-xs text-slate-500 mt-1" data-ar="count"></div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex items-center gap-1.5" data-ar="years"></div>
            <input data-ar="q" type="search" placeholder="股號、股名或主辦券商"
              class="px-3 py-2 rounded-xl border border-slate-300 text-sm w-48 focus:outline-none focus:border-indigo-500">
            <select data-ar="sort" class="px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              ${Object.keys(SORTS).map(k => `<option value="${k}">${SORTS[k][0]}</option>`).join('')}
            </select>
            <label class="flex items-center gap-1.5 text-xs text-slate-500">顯示
              <select data-ar="size" class="px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white text-slate-800">
                <option value="10">10 筆</option><option value="15">15 筆</option><option value="30">30 筆</option><option value="50">50 筆</option><option value="0">全部</option>
              </select>
            </label>
          </div>
        </div>
        <div class="mt-4 border-t border-slate-200" data-ar="rows"></div>
        <div class="text-center mt-3" data-ar="more"></div>
        <div class="text-xs text-slate-500 mt-3 leading-relaxed">
          「${esc(o.diffLabel)}」＝以最低得標價取得 1 張之成本（最低得標價 × 1,000 股，加計得標手續費與投標處理費），與撥券日收盤價 × 1,000 股之差額及其占成本之百分比；未計賣出時的證券交易稅與券商手續費。投標倍數＝合格投標數量 ÷ 競拍數量。不含可轉換公司債及已取消之競拍案。
          資料來源：臺灣證券交易所競價拍賣公告、證交所及櫃買中心個股日成交資訊（資料日期 ${esc(data.updated || '')}）。${esc(o.note)}
        </div>
      </section>`;

    const $ = k => root.querySelector(`[data-ar="${k}"]`);
    const cell = (value, label, extra) => `<div class="text-right min-w-0">
        <div class="text-base font-bold text-slate-900 tabular-nums ${extra || ''}">${value}</div>
        <div class="text-xs text-slate-500 mt-0.5">${label}</div></div>`;

    function row(r) {
      let diff;
      if (typeof r.diff_per_lot === 'number') {
        // 台股慣例：正數紅色、負數綠色
        const color = r.diff_per_lot > 0 ? 'text-rose-600' : r.diff_per_lot < 0 ? 'text-emerald-700' : '';
        diff = cell(`${signed(r.diff_per_lot)} 元<span class="text-sm font-semibold ml-1.5">(${r.diff_pct > 0 ? '+' : r.diff_pct < 0 ? '−' : ''}${Math.abs(r.diff_pct).toFixed(1)}%)</span>`, esc(o.diffLabel), color);
      } else {
        diff = cell('—', '尚未撥券');
      }
      const closeNote = r.listing_close && r.listing_close_date && r.listing_close_date !== r.listing_date ? `（${esc(r.listing_close_date.slice(5))}）` : '';
      return `<div class="grid grid-cols-2 md:grid-cols-12 gap-x-4 gap-y-3 items-center py-3.5 px-1 border-b border-slate-200 hover:bg-slate-50">
          <div class="col-span-2 md:col-span-3 min-w-0">
            <div class="text-base font-extrabold text-slate-900">${esc(r.code)} ${esc(r.name)}</div>
            <div class="text-xs text-slate-500 mt-0.5">投標 ${esc(r.bid_start)} ~ ${esc(String(r.bid_end || '').slice(5))}</div>
            <div class="text-xs text-slate-500">開標 ${esc(r.open_date)}</div>
          </div>
          <div class="md:col-span-2">${cell(num(r.lowest_win), '最低得標價')}</div>
          <div class="md:col-span-2">${cell(num(r.avg_win), '得標均價')}</div>
          <div class="md:col-span-1">${cell(num(r.bid_multiple), '投標倍數')}</div>
          <div class="md:col-span-1">${cell(num(r.listing_close), '撥券日收盤' + closeNote)}</div>
          <div class="col-span-2 md:col-span-3">${diff}</div>
        </div>`;
    }

    function render() {
      $('years').innerHTML = years.map(y => `<button data-year="${esc(y)}" class="px-3 py-2 rounded-xl text-xs font-bold transition ${y === state.year ? 'tab-active' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">${esc(y)} 年</button>`).join('');
      const kw = state.q.trim().toLowerCase();
      const list = records
        .filter(r => String(r.open_date).startsWith(state.year))
        .filter(r => !kw || `${r.code} ${r.name} ${r.underwriter || ''}`.toLowerCase().includes(kw))
        .sort(SORTS[state.sort][1]);
      const shown = state.size > 0 ? list.slice(0, state.size) : list;
      $('count').textContent = `${state.year} 年明細・共 ${list.length} 件，顯示 ${shown.length} 件（依開標日歸屬年度）`;
      $('more').innerHTML = shown.length < list.length
        ? `<button data-more="1" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition">顯示全部 ${list.length} 件</button>` : '';
      $('rows').innerHTML = shown.length ? shown.map(row).join('') : '<div class="py-10 text-center text-sm text-slate-500">沒有符合條件的競拍案。</div>';
    }

    $('years').addEventListener('click', e => {
      const y = e.target && e.target.getAttribute('data-year');
      if (y) { state.year = y; render(); }
    });
    $('q').addEventListener('input', e => { state.q = e.target.value; render(); });
    $('size').addEventListener('change', e => { state.size = Number(e.target.value); render(); });
    $('more').addEventListener('click', e => {
      if (e.target && e.target.getAttribute('data-more')) { state.size = 0; $('size').value = '0'; render(); }
    });
    $('sort').addEventListener('change', e => { state.sort = e.target.value; render(); });
    render();
  };
})();
