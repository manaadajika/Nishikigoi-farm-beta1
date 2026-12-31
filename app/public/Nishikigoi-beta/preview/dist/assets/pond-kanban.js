// Kanban catatan of the pond form (Data Kolam > Formulir Kolam).
// Cards stand side by side, can be dragged left/right by their handle, and each has its own recording date, note and quantity
// (Qty Kanban) with a history of additions/subtractions. A deleted card goes to History Catatan, where it can be restored.
// The page (farm-ponds) tells this file which pond is open with the event "pond-detail-open"; after changes it hears "pond-kanban-changed".
function pondKanbanBoot() {
  'use strict'

  var root = document.querySelector('[data-pond-kanban]')
  if (!root) return
  var board = root.querySelector('[data-kanban-board]')
  var totalBox = root.querySelector('[data-kanban-total]')
  var message = root.querySelector('[data-kanban-message]')
  var addButton = root.querySelector('[data-kanban-add]')
  var deletedBox = document.querySelector('[data-kanban-deleted]')
  var detailModal = document.getElementById('pond-detail-modal')
  var pondId = null
  var changed = false
  var cards = {}
  var saveTimers = {}

  var style = document.createElement('style')
  style.textContent =
    '.pk-board{display:flex;flex-direction:column;gap:.75rem;padding:.25rem 0 .5rem}' +
    '.pk-card{flex:0 0 auto;width:100%;border:1px solid var(--tblr-border-color,#dee2e6);border-radius:.5rem;background:var(--tblr-bg-surface,#fff);padding:.6rem;display:flex;flex-direction:column;gap:.45rem}' +
    '.pk-card.pk-dragging{box-shadow:0 10px 28px rgba(0,0,0,.35);outline:2px solid var(--tblr-primary,#206bc4);cursor:grabbing;position:relative}' +
    '.pk-card[data-has-color]{border:1px solid var(--pk-color);border-top:4px solid var(--pk-color);background:color-mix(in srgb,var(--pk-color) 10%,var(--tblr-bg-surface,#fff))}' +
    '.pk-colorbtn{flex:0 0 auto;width:1.6rem;height:1.6rem;border-radius:50%;border:2px solid var(--tblr-border-color,#adb5bd);background:var(--pk-color,transparent);padding:0;cursor:pointer}' +
    '.pk-palette{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}' +
    '.pk-palette[hidden]{display:none}' +
    '.pk-swatch{box-sizing:border-box;width:1.5rem;height:1.5rem;min-width:1.5rem;border-radius:50%;border:2px solid rgba(255,255,255,.55);padding:0;cursor:pointer;flex:0 0 auto;display:inline-block;line-height:0}' +
    '.pk-swatch-custom{position:relative;background:conic-gradient(from 0deg,#f03e3e,#f59f00,#fcc419,#37b24d,#1098ad,#4263eb,#ae3ec9,#f03e3e);background-origin:border-box;background-clip:border-box}' +
    '.pk-swatch-custom input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0;border-radius:50%;-webkit-appearance:none;appearance:none}' +
    '.pk-swatch-custom input::-webkit-color-swatch-wrapper{padding:0}' +
    '.pk-swatch-custom input::-webkit-color-swatch{border:0;border-radius:50%}' +
    '.pk-images-head{display:flex;align-items:center;gap:.5rem}' +
    '.pk-images{display:flex;flex-wrap:wrap;gap:.35rem}' +
    '.pk-thumb{position:relative;flex:0 0 auto;width:3.4rem;aspect-ratio:2/3;border-radius:.35rem;overflow:hidden;border:1px solid var(--tblr-border-color,#dee2e6);background:rgba(127,127,127,.12);cursor:zoom-in}' +
    '.pk-thumb img{display:block;width:100%;height:100%;object-fit:cover}' +
    '.pk-thumb-x{position:absolute;top:2px;right:2px;width:1.15rem;height:1.15rem;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.62);color:#fff;font-size:.8rem;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
    '.pk-thumb-x:hover{background:#d63939}' +
    '.pk-thumb-add{display:flex;align-items:center;justify-content:center;border-style:dashed;color:var(--tblr-secondary,#6c7a91);font-size:1.4rem;cursor:pointer;margin:0}' +
    '.pk-thumb-add:hover{border-color:var(--tblr-primary,#206bc4);color:var(--tblr-primary,#206bc4)}' +
    '.pk-thumb-add input{display:none}' +
    '.pk-card.pk-drop{outline:2px dashed var(--tblr-primary,#206bc4)}' +
    '.pk-head{display:flex;gap:.35rem;align-items:center}' +
    '.pk-grip{flex:0 0 auto;cursor:grab;touch-action:none;user-select:none;padding:.45rem .6rem;margin:-.2rem -.15rem;border-radius:.3rem;color:var(--tblr-secondary,#6c7a91);font-size:1.1rem;line-height:1}' +
    '.pk-grip:hover{background:rgba(127,127,127,.15)}' +
    '.pk-title{font-weight:600}' +
    '.pk-body{resize:vertical;min-height:6rem}' +
    '.pk-qty{display:flex;align-items:center;gap:.5rem}' +
    '.pk-actions{display:flex;align-items:stretch;gap:.3rem;flex-wrap:nowrap}' +
    '.pk-actions .btn{flex:1 1 0;min-width:0;padding:.25rem .3rem;font-size:.78rem;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;height:1.9rem}' +
    '.pk-actions .btn-icon{flex:0 0 1.9rem;font-weight:700;font-size:1rem;line-height:1}' +
    '.pk-qty-input{flex:1 1 auto;min-width:0;text-align:center;font-weight:700}' +
    '.pk-qty-label{font-size:.78rem;color:var(--tblr-secondary,#6c7a91);white-space:nowrap}' +
    '.pk-qtyform{display:flex;flex-direction:column;gap:.35rem;padding:.5rem;border-radius:.4rem;background:rgba(127,127,127,.1)}' +
    '.pk-qtyform[hidden]{display:none}' +
    '.pk-log{font-size:.8rem;max-height:9rem;overflow:auto;border-top:1px solid var(--tblr-border-color,#dee2e6);padding-top:.35rem}' +
    '.pk-log div{display:flex;justify-content:space-between;gap:.5rem;padding:.1rem 0}' +
    '.pk-logdel{flex:0 0 auto;align-self:flex-start;border:0;background:transparent;color:var(--tblr-secondary,#6c7a91);font-size:1.05rem;line-height:1;padding:0 .3rem;cursor:pointer}.pk-logdel:hover{color:var(--tblr-danger,#d63939)}' +
    '.pk-up{color:#2fb344}.pk-down{color:#d63939}' +
    '.pk-foot{font-size:.74rem;color:var(--tblr-secondary,#6c7a91)}' +
    '.pk-empty{padding:1.2rem;color:var(--tblr-secondary,#6c7a91);text-align:center;width:100%}'
  document.head.appendChild(style)

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }
  function dateText(value) {
    if (!value) return '-'
    return window.KoiAuth && window.KoiAuth.formatDate ? window.KoiAuth.formatDate(value) : String(value).slice(0, 10)
  }
  function dateTimeText(value) {
    if (!value) return '-'
    return window.KoiAuth && window.KoiAuth.formatDateTime ? window.KoiAuth.formatDateTime(value) : String(value)
  }
  function today() {
    var d = new Date()
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)
  }
  function say(text, bad) {
    if (!message) return
    message.textContent = text || ''
    message.className = 'form-hint mb-0 ' + (bad ? 'text-danger' : 'text-secondary')
  }
  function request(method, url, body) {
    return fetch(url, {
      method: method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).then(function (response) {
      return response.json().catch(function () { return {} }).then(function (data) {
        if (!response.ok) throw new Error(data.error || 'Permintaan gagal.')
        return data
      })
    })
  }
  function api(path) { return '/api' + path }

  // ---- pictures of a card: small 2:3 thumbnails from left to right, a "+" tile to add, x to remove, click to zoom ----------------------------------
  function imagesOf(item) {
    var list = item && item.images
    if (typeof list === 'string') { try { list = JSON.parse(list) } catch (e) { list = [] } }
    return Array.isArray(list) ? list.filter(Boolean) : []
  }
  function thumbSrc(url) {
    var match = /^\/api\/uploads\/(.+)$/.exec(String(url || ''))
    return match ? '/api/thumb/240/' + match[1] : url
  }
  function imagesHtml(item) {
    return imagesOf(item).map(function (url, index) {
      return '<div class="pk-thumb" data-k-thumb="' + index + '" title="Klik untuk memperbesar"><img src="' + esc(thumbSrc(url)) + '" alt="" loading="lazy" decoding="async" />' +
        '<button class="pk-thumb-x" type="button" data-k-img-del="' + index + '" data-role-required="farm-operate" title="Hapus gambar" aria-label="Hapus gambar">&times;</button></div>'
    }).join('') +
      '<label class="pk-thumb pk-thumb-add" data-role-required="farm-operate" title="Lampirkan gambar (boleh banyak, atau tempel dengan Ctrl+V)">+<input type="file" accept="image/*" multiple data-k-img-input /></label>'
  }
  function refreshImages(cardEl) {
    var id = cardEl.getAttribute('data-kanban-card')
    var item = cards[id] || {}
    cardEl.querySelector('[data-k-images]').innerHTML = imagesHtml(item)
    var count = imagesOf(item).length
    cardEl.querySelector('[data-k-img-count]').textContent = count ? 'Gambar (' + count + ')' : ''
    cardEl.querySelector('[data-k-img-gallery]').hidden = count === 0
  }
  // shrink a picture before it is sent (like the pond documentation does): at most 1600 px on the long side, JPEG
  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader()
      reader.onload = function () { resolve(reader.result) }
      reader.onerror = function () { reject(new Error('Gambar gagal dibaca.')) }
      reader.readAsDataURL(file)
    })
  }
  function shrinkImage(file) {
    return readAsDataUrl(file).then(function (dataUrl) {
      if (file.type === 'image/gif') return dataUrl
      return new Promise(function (resolve) {
        var image = new Image()
        image.onload = function () {
          var scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
          var canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
          resolve(canvas.toDataURL('image/jpeg', 0.76))
        }
        image.onerror = function () { resolve(dataUrl) }
        image.src = dataUrl
      })
    })
  }
  function attachImages(cardEl, files) {
    files = Array.prototype.filter.call(files || [], function (file) { return /^image\//.test(file.type) })
    if (!files.length) return
    var id = cardEl.getAttribute('data-kanban-card')
    var foot = cardEl.querySelector('[data-k-foot]')
    var done = 0
    say('Mengunggah ' + files.length + ' gambar...')
    // a few at a time, so one request never grows too big
    var batches = []
    for (var i = 0; i < files.length; i += 3) batches.push(files.slice(i, i + 3))
    batches.reduce(function (chain, batch) {
      return chain.then(function () {
        return Promise.all(batch.map(shrinkImage)).then(function (urls) {
          return request('POST', api('/ponds/kanban/' + id + '/images'), { images: urls })
        }).then(function (item) {
          changed = true
          cards[id] = Object.assign(cards[id] || {}, item)
          done += batch.length
          refreshImages(cardEl)
          say('Mengunggah gambar: ' + done + ' dari ' + files.length)
        })
      })
    }, Promise.resolve()).then(function () {
      say('')
      foot.classList.remove('text-danger')
    }).catch(function (error) {
      say(error.message || 'Gambar gagal diunggah.', true)
      refreshImages(cardEl)
    })
  }
  function zoomImage(cardEl, index) {
    var id = cardEl.getAttribute('data-kanban-card')
    var list = imagesOf(cards[id])
    if (!list.length) return
    index = (index + list.length) % list.length
    var title = cardEl.querySelector('[data-k-title]').value.trim() || 'Kanban'
    var nav = list.length > 1 ? {
      prev: function () { zoomImage(cardEl, index - 1) },
      next: function () { zoomImage(cardEl, index + 1) },
    } : undefined
    if (window.KoiAuth && window.KoiAuth.zoomPhoto) window.KoiAuth.zoomPhoto(list[index], title, ['Gambar ' + (index + 1) + ' dari ' + list.length], nav)
    else window.open(list[index], '_blank')
  }

  var PALETTE = ['#4263eb', '#1098ad', '#37b24d', '#f59f00', '#f76707', '#e03131', '#d6336c', '#ae3ec9', '#7048e8', '#868e96']

  // a quantity of 0 is shown as an empty box (a new card starts empty, nothing to wipe before typing)
  function qtyText(value) { var n = Number(value || 0); return n ? String(n) : '' }

  function cardHtml(item) {
    return '' +
      '<div class="pk-card" data-kanban-card="' + item.id + '"' + (item.color ? ' data-has-color style="--pk-color:' + esc(item.color) + '"' : '') + '>' +
        '<div class="pk-head">' +
          '<span class="pk-grip" data-kanban-grip title="Tahan dan geser ke atas/bawah untuk memindah urutan" aria-label="Geser kanban">&#8942;&#8942;</span>' +
          '<input class="form-control form-control-sm pk-title" data-k-title maxlength="255" placeholder="Judul kanban" aria-label="Judul kanban" data-role-disable-unless="farm-operate" value="' + esc(item.title) + '" />' +
          '<button class="pk-colorbtn" type="button" data-k-color-toggle data-role-required="farm-operate" title="Warna kartu" aria-label="Warna kartu"></button>' +
          '<button class="btn btn-sm btn-outline-danger" type="button" data-k-delete data-role-required="farm-operate" title="Hapus kanban (masuk History Catatan)" aria-label="Hapus kanban">&times;</button>' +
        '</div>' +
        '<div class="pk-palette" data-k-palette hidden>' +
          PALETTE.map(function (color) { return '<button class="pk-swatch" type="button" data-k-color="' + color + '" style="background:' + color + '" title="' + color + '" aria-label="Warna ' + color + '"></button>' }).join('') +
          '<label class="pk-swatch pk-swatch-custom" title="Warna khusus"><input type="color" data-k-color-custom value="' + esc(item.color || '#4263eb') + '" /></label>' +
          '<button class="btn btn-sm" type="button" data-k-color-theme title="Warna kartu mengikuti tema program">Sesuaikan tema</button>' +
        '</div>' +
        '<div>' +
          '<div class="pk-qty-label">Tanggal pencatatan</div>' +
          '<input type="text" class="form-control form-control-sm" data-date-parts data-k-date data-role-disable-unless="farm-operate" value="' + esc(item.note_date ? String(item.note_date).slice(0, 10) : '') + '" />' +
        '</div>' +
        '<textarea class="form-control pk-body" data-k-body rows="5" placeholder="Catatan" data-role-disable-unless="farm-operate">' + esc(item.body) + '</textarea>' +
        '<div class="pk-images-head"><span class="pk-qty-label" data-k-img-count></span><button class="btn btn-sm ms-auto" type="button" data-k-img-gallery data-role-required="database-write" title="Simpan semua gambar kartu ini ke Galeri" hidden>Simpan ke Galeri</button></div>' +
        '<div class="pk-images" data-k-images>' + imagesHtml(item) + '</div>' +
        '<div class="pk-qty">' +
          '<span class="pk-qty-label">Qty Kanban</span>' +
          '<input type="text" class="form-control form-control-sm pk-qty-input" inputmode="text" placeholder="0 atau -50" data-k-qty-input data-no-clear data-role-disable-unless="farm-operate" aria-label="Qty Kanban" value="' + qtyText(item.qty) + '" />' +
        '</div>' +
        '<div class="pk-actions">' +
          '<button class="btn btn-sm btn-icon" type="button" data-k-qty-open="-1" data-role-required="farm-operate" title="Kurangi ikan" aria-label="Kurangi ikan">&minus;</button>' +
          '<button class="btn btn-sm btn-icon" type="button" data-k-qty-open="1" data-role-required="farm-operate" title="Tambah ikan" aria-label="Tambah ikan">+</button>' +
          '<button class="btn btn-sm" type="button" data-k-move-open data-role-required="farm-operate" title="Pindahkan kartu ini ke kolam lain">Pindah</button>' +
          '<button class="btn btn-sm" type="button" data-k-split-open data-role-required="farm-operate" title="Pecah sebagian ikan ke kartu baru">Pecah</button>' +
          '<button class="btn btn-sm" type="button" data-k-log-toggle>Riwayat</button>' +
        '</div>' +
        '<div class="pk-qtyform" data-k-qtyform hidden>' +
          '<strong data-k-qtymode></strong>' +
          '<input type="number" class="form-control form-control-sm" min="1" step="1" inputmode="numeric" data-k-delta placeholder="Jumlah ikan" />' +
          '<input type="text" class="form-control form-control-sm" data-date-parts data-k-logdate value="' + today() + '" />' +
          '<input type="text" class="form-control form-control-sm" maxlength="500" data-k-lognote placeholder="Keterangan (boleh kosong)" />' +
          '<div class="d-flex gap-2"><button class="btn btn-sm btn-primary" type="button" data-k-qty-save>Catat</button><button class="btn btn-sm" type="button" data-k-qty-cancel>Batal</button></div>' +
        '</div>' +
        '<div class="pk-qtyform" data-k-moveform hidden>' +
          '<strong>Pindahkan kartu ke kolam</strong>' +
          '<select class="form-select form-select-sm" data-k-move-target></select>' +
          '<div class="d-flex gap-2"><button class="btn btn-sm btn-primary" type="button" data-k-move-save>Pindahkan</button><button class="btn btn-sm" type="button" data-k-form-cancel>Batal</button></div>' +
        '</div>' +
        '<div class="pk-qtyform" data-k-splitform hidden>' +
          '<strong>Pecah kanban</strong>' +
          '<input type="number" class="form-control form-control-sm" min="1" step="1" inputmode="numeric" data-k-split-qty />' +
          '<input type="text" class="form-control form-control-sm" maxlength="255" data-k-split-title placeholder="Judul kartu baru (boleh kosong)" />' +
          '<select class="form-select form-select-sm" data-k-split-target></select>' +
          '<div class="pk-qty-label">Catatan dan tanggal disalin ke kartu baru.</div>' +
          '<div class="d-flex gap-2"><button class="btn btn-sm btn-primary" type="button" data-k-split-save>Pecah</button><button class="btn btn-sm" type="button" data-k-form-cancel>Batal</button></div>' +
        '</div>' +
        '<div class="pk-log" data-k-log hidden></div>' +
        '<div class="pk-foot" data-k-foot>' + footText(item) + '</div>' +
      '</div>'
  }
  function footText(item) {
    return 'Dibuat ' + esc(item.created_by || '-') + ' &middot; diubah ' + esc(dateTimeText(item.updated_at))
  }

  function updateTotal() {
    var total = 0
    Object.keys(cards).forEach(function (id) { total += Number(cards[id].qty || 0) })
    if (totalBox) totalBox.textContent = ''
    var manual = document.getElementById('pond-detail-unphotographed')
    if (manual) manual.value = total
  }

  function renderBoard(items) {
    cards = {}
    items.forEach(function (item) { cards[item.id] = item })
    board.innerHTML = items.length ? items.map(cardHtml).join('') : '<div class="pk-empty">Belum ada kanban. Tekan "Tambah Kanban" untuk mulai mencatat.</div>'
    updateTotal()
    cardEls().forEach(refreshImages)
  }

  function renderDeleted(items) {
    if (!deletedBox) return
    if (!items.length) {
      deletedBox.innerHTML = ''
      return
    }
    deletedBox.innerHTML = '<div class="list-group-item bg-transparent fw-semibold">Kanban dihapus (' + items.length + ')</div>' + items.map(function (item) {
      return '<div class="list-group-item" data-kanban-deleted-item="' + item.id + '">' +
        '<div class="d-flex justify-content-between gap-3 flex-wrap">' +
          '<div style="min-width:0">' +
            '<div class="text-secondary small">Dihapus ' + esc(dateTimeText(item.deleted_at)) + ' oleh ' + esc(item.deleted_by || '-') + '</div>' +
            '<div class="fw-semibold">' + esc(item.title || '(tanpa judul)') + ' <span class="text-secondary fw-normal">&middot; ' + esc(dateText(item.note_date)) + ' &middot; Qty ' + Number(item.qty || 0) + '</span></div>' +
            (item.body ? '<div style="white-space:pre-wrap">' + esc(item.body) + '</div>' : '') +
          '</div>' +
          '<div class="d-flex gap-2 align-items-start">' +
            '<button class="btn btn-sm" type="button" data-k-restore="' + item.id + '" data-role-required="farm-operate">Pulihkan</button>' +
            '<button class="btn btn-sm btn-outline-danger" type="button" data-k-purge="' + item.id + '" data-role-required="farm-operate">Hapus Permanen</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    }).join('')
  }

  function load(id) {
    pondId = id
    say('')
    board.innerHTML = '<div class="pk-empty"><span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Memuat kanban...</div>'
    return request('GET', api('/ponds/' + id + '/kanban')).then(function (data) {
      if (pondId !== id) return
      renderBoard(data.items || [])
      renderDeleted(data.deleted || [])
    }).catch(function (error) {
      board.innerHTML = '<div class="pk-empty text-danger">' + esc(error.message || 'Kanban gagal dimuat.') + '</div>'
    })
  }
  function reload() { return pondId ? load(pondId) : Promise.resolve() }

  // ---- saving a card's title / date / note -------------------------------------------------------------------------------------------
  function saveCard(cardEl) {
    var id = cardEl.getAttribute('data-kanban-card')
    var payload = {
      title: cardEl.querySelector('[data-k-title]').value,
      body: cardEl.querySelector('[data-k-body]').value,
      note_date: cardEl.querySelector('[data-k-date]').value,
    }
    var foot = cardEl.querySelector('[data-k-foot]')
    return request('PATCH', api('/ponds/kanban/' + id), payload).then(function (item) {
      changed = true
      cards[id] = Object.assign(cards[id] || {}, item)
      foot.innerHTML = 'Tersimpan &middot; ' + footText(item)
      say('')
    }).catch(function (error) {
      foot.textContent = error.message || 'Gagal menyimpan.'
      foot.classList.add('text-danger')
      say(error.message || 'Kanban gagal disimpan.', true)
    })
  }
  function scheduleSave(cardEl, delay) {
    var id = cardEl.getAttribute('data-kanban-card')
    cardEl.querySelector('[data-k-foot]').classList.remove('text-danger')
    clearTimeout(saveTimers[id])
    saveTimers[id] = setTimeout(function () { delete saveTimers[id]; saveCard(cardEl) }, delay)
  }
  function flush() {
    Object.keys(saveTimers).forEach(function (id) {
      clearTimeout(saveTimers[id])
      delete saveTimers[id]
      var el = board.querySelector('[data-kanban-card="' + id + '"]')
      if (el) saveCard(el)
    })
  }

  board.addEventListener('input', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    if (!cardEl) return
    if (event.target.matches('[data-k-title],[data-k-body]')) scheduleSave(cardEl, 800)
    else if (event.target.matches('[data-k-date]')) scheduleSave(cardEl, 300)
  })
  board.addEventListener('focusout', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    if (cardEl && cardEl.querySelector('[data-k-foot]') && saveTimers[cardEl.getAttribute('data-kanban-card')]) {
      clearTimeout(saveTimers[cardEl.getAttribute('data-kanban-card')])
      delete saveTimers[cardEl.getAttribute('data-kanban-card')]
      saveCard(cardEl)
    }
  })

  // ---- quantity ------------------------------------------------------------------------------------------------------------------------
  function renderLog(cardEl, rows) {
    var box = cardEl.querySelector('[data-k-log]')
    box.innerHTML = rows.length ? rows.map(function (row) {
      var up = Number(row.delta) > 0
      var moved = Number(row.delta) === 0
      return '<div data-k-log-row="' + row.id + '"><span>' + esc(dateText(row.log_date)) + (row.notes ? ' &middot; ' + esc(row.notes) : '') + '<br><span class="text-secondary">' + esc(row.actor || '-') + '</span></span>' +
        (moved ? '<span class="text-secondary">qty ' + Number(row.qty_after) + '</span>' : '<span class="' + (up ? 'pk-up' : 'pk-down') + '">' + (up ? '+' : '') + Number(row.delta) + ' &rarr; ' + Number(row.qty_after) + '</span>') +
        '<button class="pk-logdel" type="button" data-k-log-del="' + row.id + '" data-role-required="farm-operate" title="Hapus catatan riwayat ini" aria-label="Hapus catatan riwayat ini">&times;</button></div>'
    }).join('') : '<div class="text-secondary">Belum ada riwayat jumlah.</div>'
  }
  function loadLog(cardEl) {
    var id = cardEl.getAttribute('data-kanban-card')
    return request('GET', api('/ponds/kanban/' + id + '/qty-log')).then(function (rows) { renderLog(cardEl, rows) }).catch(function () {
      cardEl.querySelector('[data-k-log]').textContent = 'Riwayat gagal dimuat.'
    })
  }

  // ---- Pindah / Pecah: the ponds a card can go to --------------------------------------------------------------------------------------------
  var pondList = null
  function withPondOptions(done) {
    if (pondList) return done(pondList)
    request('GET', api('/ponds/options')).then(function (list) { pondList = list; done(list) }).catch(function (error) { say(error.message || 'Daftar kolam gagal dimuat.', true) })
  }
  function optionsHtml(list, firstLabel, includeArea) {
    var groups = {}
    var order = []
    list.forEach(function (pond) {
      if (String(pond.id) === String(pondId)) return
      if (!groups[pond.location]) { groups[pond.location] = []; order.push(pond.location) }
      groups[pond.location].push(pond)
    })
    return '<option value="">' + esc(firstLabel) + '</option>' + order.map(function (area) {
      var areaOption = includeArea && area && area !== 'Tanpa Area'
        ? '<option value="area:' + esc(encodeURIComponent(area)) + '" data-group-head>Area: ' + esc(area) + '</option>'
        : ''
      return '<optgroup label="' + esc(area) + '">' + areaOption + groups[area].map(function (pond) { return '<option value="' + pond.id + '">' + esc(pond.name) + '</option>' }).join('') + '</optgroup>'
    }).join('')
  }
  function closeForms(cardEl) {
    ;['[data-k-qtyform]', '[data-k-moveform]', '[data-k-splitform]'].forEach(function (selector) {
      var form = cardEl.querySelector(selector)
      if (form) form.hidden = true
    })
  }

  // ---- colour of a card: random at first, a chosen one, or "Sesuaikan tema" (no colour, follows the theme) -------------------------------------------------
  function setColor(cardEl, color, save) {
    var id = cardEl.getAttribute('data-kanban-card')
    if (color) {
      cardEl.style.setProperty('--pk-color', color)
      cardEl.setAttribute('data-has-color', '')
    } else {
      cardEl.style.removeProperty('--pk-color')
      cardEl.removeAttribute('data-has-color')
    }
    cards[id] = Object.assign(cards[id] || {}, { color: color })
    if (!save) return
    request('PATCH', api('/ponds/kanban/' + id), { color: color }).then(function () { changed = true; say('') }).catch(function (error) { say(error.message || 'Warna gagal disimpan.', true) })
  }
  board.addEventListener('input', function (event) {
    var custom = event.target.closest('[data-k-color-custom]')
    if (custom) setColor(custom.closest('[data-kanban-card]'), custom.value, false)
  })
  board.addEventListener('change', function (event) {
    var custom = event.target.closest('[data-k-color-custom]')
    if (custom) setColor(custom.closest('[data-kanban-card]'), custom.value, true)
  })

  board.addEventListener('change', function (event) {
    var input = event.target.closest('[data-k-img-input]')
    if (!input) return
    attachImages(input.closest('[data-kanban-card]'), input.files)
    input.value = ''
  })
  // a picture copied to the clipboard is pasted into the card with Ctrl+V
  board.addEventListener('paste', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    var files = event.clipboardData && event.clipboardData.files
    if (!cardEl || !files || !files.length) return
    var images = Array.prototype.filter.call(files, function (file) { return /^image\//.test(file.type) })
    if (!images.length) return
    event.preventDefault()
    attachImages(cardEl, images)
  })
  // pictures can also be dropped on a card
  board.addEventListener('dragover', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    if (!cardEl || !event.dataTransfer || Array.prototype.indexOf.call(event.dataTransfer.types || [], 'Files') < 0) return
    event.preventDefault()
    cardEl.classList.add('pk-drop')
  })
  board.addEventListener('dragleave', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    if (cardEl && !cardEl.contains(event.relatedTarget)) cardEl.classList.remove('pk-drop')
  })
  board.addEventListener('drop', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    if (!cardEl) return
    cardEl.classList.remove('pk-drop')
    if (!event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) return
    event.preventDefault()
    attachImages(cardEl, event.dataTransfer.files)
  })

  // - / + open a small form (amount, day, note); a number typed in the box sets the quantity to that number. The history keeps the day and who did it.
  function setQty(cardEl, change, done) {
    var id = cardEl.getAttribute('data-kanban-card')
    var input = cardEl.querySelector('[data-k-qty-input]')
    input.disabled = true
    request('POST', api('/ponds/kanban/' + id + '/qty'), change).then(function (data) {
      changed = true
      cards[id] = Object.assign(cards[id] || {}, data.kanban)
      input.value = qtyText(data.kanban.qty)
      updateTotal()
      say('')
      if (!cardEl.querySelector('[data-k-log]').hidden) loadLog(cardEl)
      if (done) done(true)
    }).catch(function (error) {
      input.value = qtyText((cards[id] || {}).qty)
      say(error.message || 'Jumlah gagal disimpan.', true)
      if (done) done(false)
    }).then(function () { input.disabled = false })
  }
  // touching the quantity box selects all of it, so a new number can be typed at once without erasing the old one
  function selectQty(event) {
    var input = event.target.closest && event.target.closest('[data-k-qty-input]')
    if (!input || input.disabled) return
    window.setTimeout(function () { try { input.select() } catch (error) { /* some inputs refuse a selection */ } }, 0)
  }
  board.addEventListener('focusin', selectQty)
  board.addEventListener('click', selectQty)
  board.addEventListener('blur', function (event) {
    var input = event.target.closest && event.target.closest('[data-k-qty-input]')
    if (!input) return
    if (String(input.value || '').trim() === '0' || String(input.value || '').trim() === '-0') input.value = ''
  }, true)
  board.addEventListener('change', function (event) {
    var input = event.target.closest('[data-k-qty-input]')
    if (!input) return
    var cardEl = input.closest('[data-kanban-card]')
    var id = cardEl.getAttribute('data-kanban-card')
    var raw = String(input.value || '').trim()
    if (raw === '' && !Number((cards[id] || {}).qty || 0)) { input.value = ''; return } // still empty: nothing to save (and never show a typed 0)
    // Accept plain integers ("50", "-50") and parenthesized negatives ("(-50)")
    var normalized = raw.replace(/^\(\s*([+-]?\d+)\s*\)$/, '$1')
    if (raw === '') normalized = '0'
    if (!/^[+-]?\d+$/.test(normalized)) {
      input.value = qtyText((cards[id] || {}).qty)
      say('Isi jumlah ikan dengan angka bulat (contoh: 50 atau -50).', true)
      return
    }
    var value = parseInt(normalized, 10)
    if (value === 0) input.value = '' // 0 means empty (a notes-only card): never leave the literal 0 behind
    if (value === Number((cards[id] || {}).qty || 0)) return
    setQty(cardEl, { set: value })
  })

  board.addEventListener('click', function (event) {
    var cardEl = event.target.closest('[data-kanban-card]')
    if (!cardEl) return
    var id = cardEl.getAttribute('data-kanban-card')

    var logDel = event.target.closest('[data-k-log-del]')
    if (logDel) {
      Promise.resolve(window.KoiDialog ? window.KoiDialog.confirm({ title: 'Hapus catatan riwayat?', message: 'Hanya catatan riwayat ini yang dihapus. Qty Kanban sekarang tidak berubah.', confirmText: 'Hapus', danger: true }) : window.confirm('Hapus catatan riwayat ini?')).then(function (yes) {
        if (!yes) return
        request('DELETE', api('/ponds/kanban/qty-log/' + logDel.getAttribute('data-k-log-del'))).then(function () { loadLog(cardEl) }).catch(function (error) { say(error.message || 'Riwayat gagal dihapus.', true) })
      })
      return
    }

    var open = event.target.closest('[data-k-qty-open]')
    if (open) {
      var form = cardEl.querySelector('[data-k-qtyform]')
      var sign = Number(open.getAttribute('data-k-qty-open'))
      form.setAttribute('data-sign', sign)
      form.querySelector('[data-k-qtymode]').textContent = sign > 0 ? 'Tambah ikan' : 'Kurangi ikan'
      form.querySelector('[data-k-delta]').value = ''
      form.querySelector('[data-k-lognote]').value = ''
      form.querySelector('[data-k-logdate]').value = today()
      form.hidden = false
      form.querySelector('[data-k-delta]').focus()
      return
    }
    if (event.target.closest('[data-k-qty-cancel]')) {
      cardEl.querySelector('[data-k-qtyform]').hidden = true
      return
    }
    if (event.target.closest('[data-k-qty-save]')) {
      var f = cardEl.querySelector('[data-k-qtyform]')
      var amount = parseInt(f.querySelector('[data-k-delta]').value, 10)
      if (!amount || amount < 1) { say('Isi jumlah ikan (angka 1 atau lebih).', true); return }
      var btn = event.target.closest('[data-k-qty-save]')
      btn.disabled = true
      setQty(cardEl, {
        delta: amount * Number(f.getAttribute('data-sign') || 1),
        log_date: f.querySelector('[data-k-logdate]').value,
        notes: f.querySelector('[data-k-lognote]').value,
      }, function (ok) {
        btn.disabled = false
        if (ok) f.hidden = true
      })
      return
    }
    var imgDel = event.target.closest('[data-k-img-del]')
    if (imgDel) {
      event.stopPropagation()
      var delIndex = Number(imgDel.getAttribute('data-k-img-del'))
      var delUrl = imagesOf(cards[id])[delIndex]
      if (!delUrl) return
      Promise.resolve(window.KoiDialog ? window.KoiDialog.confirm('Hapus gambar ini dari kanban?') : window.confirm('Hapus gambar ini dari kanban?')).then(function (ok) {
        if (!ok) return
        return request('POST', api('/ponds/kanban/' + id + '/images/remove'), { url: delUrl }).then(function (item) {
          changed = true
          cards[id] = Object.assign(cards[id] || {}, item)
          refreshImages(cardEl)
        }).catch(function (error) { say(error.message || 'Gambar gagal dihapus.', true) })
      })
      return
    }
    var thumb = event.target.closest('[data-k-thumb]')
    if (thumb) {
      zoomImage(cardEl, Number(thumb.getAttribute('data-k-thumb')))
      return
    }
    var toGallery = event.target.closest('[data-k-img-gallery]')
    if (toGallery) {
      var galleryList = imagesOf(cards[id])
      if (!galleryList.length) return
      toGallery.disabled = true
      var now = new Date()
      var titleText = cardEl.querySelector('[data-k-title]').value.trim() || 'Kanban'
      request('POST', api('/gallery'), {
        pond_id: pondId,
        title: 'Kanban ' + titleText,
        gallery_date: now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2),
        images: galleryList.map(function (url) { return { image_url: url, media_type: 'image' } }),
      }).then(function () { say(galleryList.length + ' gambar disimpan ke Galeri: Kanban ' + titleText + '.') })
        .catch(function (error) { say(error.message || 'Gagal menyimpan ke Galeri.', true) })
        .then(function () { toGallery.disabled = false })
      return
    }
    if (event.target.closest('[data-k-color-toggle]')) {
      var palette = cardEl.querySelector('[data-k-palette]')
      palette.hidden = !palette.hidden
      return
    }
    var swatch = event.target.closest('[data-k-color]')
    if (swatch) {
      setColor(cardEl, swatch.getAttribute('data-k-color'), true)
      return
    }
    if (event.target.closest('[data-k-color-theme]')) {
      setColor(cardEl, '', true)
      cardEl.querySelector('[data-k-palette]').hidden = true
      return
    }
    var moveOpen = event.target.closest('[data-k-move-open]')
    var splitOpen = event.target.closest('[data-k-split-open]')
    if (moveOpen || splitOpen) {
      closeForms(cardEl)
      withPondOptions(function (list) {
        if (moveOpen) {
          var mf = cardEl.querySelector('[data-k-moveform]')
          mf.querySelector('[data-k-move-target]').innerHTML = optionsHtml(list, 'Pilih kolam tujuan...', true)
          mf.hidden = false
        } else {
          var sf = cardEl.querySelector('[data-k-splitform]')
          var qtyNow = Number((cards[id] || {}).qty || 0)
          var qtyBox = sf.querySelector('[data-k-split-qty]')
          qtyBox.value = ''
          qtyBox.placeholder = 'Jumlah ikan dipisah (maks ' + qtyNow + ')'
          sf.querySelector('[data-k-split-title]').value = ''
          sf.querySelector('[data-k-split-target]').innerHTML = optionsHtml(list, 'Kolam ini')
          sf.hidden = false
          qtyBox.focus()
        }
      })
      return
    }
    if (event.target.closest('[data-k-form-cancel]')) {
      closeForms(cardEl)
      return
    }
    if (event.target.closest('[data-k-move-save]')) {
      var target = cardEl.querySelector('[data-k-move-target]').value
      if (!target) { say('Pilih kolam tujuan.', true); return }
      if (String(target).indexOf('area:') === 0) { say('Kanban harus berada di kolam tertentu — pilih kolam di dalam area tersebut.', true); return }
      var moveBtn = event.target.closest('[data-k-move-save]')
      moveBtn.disabled = true
      flush()
      request('POST', api('/ponds/kanban/' + id + '/move'), { pond_id: Number(target) }).then(function () {
        changed = true
        return reload().then(function () { say('Kanban dipindahkan ke kolam tujuan.') })
      }).catch(function (error) { moveBtn.disabled = false; say(error.message || 'Kanban gagal dipindahkan.', true) })
      return
    }
    if (event.target.closest('[data-k-split-save]')) {
      var sform = cardEl.querySelector('[data-k-splitform]')
      var amountSplit = parseInt(sform.querySelector('[data-k-split-qty]').value, 10)
      if (!amountSplit || amountSplit < 1) { say('Isi jumlah ikan yang dipisah (angka 1 atau lebih).', true); return }
      var splitBtn = event.target.closest('[data-k-split-save]')
      splitBtn.disabled = true
      flush()
      request('POST', api('/ponds/kanban/' + id + '/split'), {
        qty: amountSplit,
        title: sform.querySelector('[data-k-split-title]').value,
        pond_id: Number(sform.querySelector('[data-k-split-target]').value) || undefined,
      }).then(function () {
        changed = true
        return reload().then(function () { say('Kanban dipecah: kartu baru dibuat.') })
      }).catch(function (error) { splitBtn.disabled = false; say(error.message || 'Kanban gagal dipecah.', true) })
      return
    }
    if (event.target.closest('[data-k-log-toggle]')) {
      var logBox = cardEl.querySelector('[data-k-log]')
      logBox.hidden = !logBox.hidden
      if (!logBox.hidden) loadLog(cardEl)
      return
    }
    if (event.target.closest('[data-k-delete]')) {
      var name = cardEl.querySelector('[data-k-title]').value.trim() || 'tanpa judul'
      Promise.resolve(window.KoiDialog ? window.KoiDialog.confirm('Hapus kanban "' + name + '"?\n\nKanban masuk ke History Catatan dan masih bisa dipulihkan.') : window.confirm('Hapus kanban ini?')).then(function (ok) {
        if (!ok) return
        flush()
        return request('DELETE', api('/ponds/kanban/' + id)).then(function () { changed = true; return reload() }).catch(function (error) { say(error.message, true) })
      })
    }
  })

  // ---- add -----------------------------------------------------------------------------------------------------------------------------
  if (addButton) {
    addButton.addEventListener('click', function () {
      if (!pondId) return
      addButton.disabled = true
      request('POST', api('/ponds/' + pondId + '/kanban'), { title: '', body: '' }).then(function () {
        changed = true
        return reload()
      }).then(function () {
        var last = board.querySelector('[data-kanban-card]:last-child [data-k-title]')
        if (last) {
          last.scrollIntoView({ block: 'center', behavior: 'smooth' })
          last.focus({ preventScroll: true })
        }
      }).catch(function (error) { say(error.message || 'Kanban gagal ditambah.', true) }).then(function () { addButton.disabled = false })
    })
  }

  // ---- deleted cards (History Catatan) -------------------------------------------------------------------------------------------------
  if (deletedBox) {
    deletedBox.addEventListener('click', function (event) {
      var restore = event.target.closest('[data-k-restore]')
      var purge = event.target.closest('[data-k-purge]')
      if (restore) {
        restore.disabled = true
        request('POST', api('/ponds/kanban/' + restore.getAttribute('data-k-restore') + '/restore')).then(function () { changed = true; return reload() }).catch(function (error) { restore.disabled = false; say(error.message, true) })
      } else if (purge) {
        var row = purge.closest('[data-kanban-deleted-item]')
        var title = row ? row.querySelector('.fw-semibold').textContent : 'kanban ini'
        Promise.resolve(window.KoiDialog ? window.KoiDialog.prompt('Hapus permanen "' + title.trim() + '"?\n\nRiwayat jumlahnya ikut hilang dan tidak bisa dikembalikan.\nKetik HAPUS untuk melanjutkan.') : 'HAPUS').then(function (answer) {
          if (answer !== 'HAPUS') return
          return request('DELETE', api('/ponds/kanban/' + purge.getAttribute('data-k-purge') + '?permanent=1')).then(function () { return reload() }).catch(function (error) { say(error.message, true) })
        })
      }
    })
  }

  // ---- dragging a card by its handle (mouse and touch) ---------------------------------------------------------------------------------------------
  // The cards stand one under the other. The card sticks to the finger/mouse (a translateY), the other cards slide aside smoothly to make
  // room, and the page scrolls by itself near the top and bottom of the screen. The order is saved once, when the card is let go.
  var drag = null
  function cardEls() { return Array.prototype.slice.call(board.querySelectorAll('[data-kanban-card]')) }
  function orderOf() { return cardEls().map(function (el) { return el.getAttribute('data-kanban-card') }) }
  function scrollParentOf(el) {
    var node = el.parentElement
    while (node && node !== document.body) {
      var overflow = getComputedStyle(node).overflowY
      if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight) return node
      node = node.parentElement
    }
    return document.scrollingElement || document.documentElement
  }

  board.addEventListener('pointerdown', function (event) {
    var grip = event.target.closest('[data-kanban-grip]')
    if (!grip || drag || (event.pointerType === 'mouse' && event.button !== 0)) return
    var cardEl = grip.closest('[data-kanban-card]')
    if (!cardEl || cardEls().length < 2) return
    event.preventDefault()
    var scroller = scrollParentOf(board)
    var rect = cardEl.getBoundingClientRect()
    drag = { card: cardEl, grip: grip, pointerId: event.pointerId, before: orderOf(), startY: event.clientY, startTop: rect.top, scroller: scroller, startScroll: scroller.scrollTop, y: event.clientY, shift: 0, raf: 0 }
    try { grip.setPointerCapture(event.pointerId) } catch (e) { /* the move events still reach the board */ }
    cardEl.classList.add('pk-dragging')
    cardEl.style.transition = 'none'
    cardEl.style.zIndex = '5'
    drag.raf = requestAnimationFrame(tick)
  })

  board.addEventListener('pointermove', function (event) {
    if (drag && event.pointerId === drag.pointerId) drag.y = event.clientY
  })

  // one frame: scroll near the top/bottom of the screen, put the card under the pointer, and let the others make room
  function tick() {
    if (!drag) return
    var edge = 70
    if (drag.y < edge) drag.scroller.scrollTop -= Math.min(28, (edge - drag.y) / 2 + 4)
    else if (drag.y > window.innerHeight - edge) drag.scroller.scrollTop += Math.min(28, (drag.y - (window.innerHeight - edge)) / 2 + 4)

    var card = drag.card
    var layoutTop = card.getBoundingClientRect().top - drag.shift
    // the pointer moved by (y - startY) and the page scrolled by (scrollTop - startScroll) since the grab
    var wanted = drag.startTop + (drag.y - drag.startY) - (drag.scroller.scrollTop - drag.startScroll)
    var height = card.getBoundingClientRect().height
    var center = wanted + height / 2

    // the slot: the number of other cards whose middle is above the dragged card's middle
    var others = cardEls().filter(function (el) { return el !== card })
    var slot = 0
    others.forEach(function (el) {
      var r = el.getBoundingClientRect()
      if (r.top + r.height / 2 < center) slot++
    })
    if (cardEls().indexOf(card) !== slot) {
      var firsts = others.map(function (el) { return el.getBoundingClientRect().top })
      board.insertBefore(card, others[slot] || null)
      // the others slide from where they were to where they are now (FLIP)
      others.forEach(function (el, index) {
        var delta = firsts[index] - el.getBoundingClientRect().top
        if (!delta) return
        el.style.transition = 'none'
        el.style.transform = 'translateY(' + delta + 'px)'
        el.getBoundingClientRect()
        el.style.transition = 'transform .18s ease'
        el.style.transform = ''
      })
      layoutTop = card.getBoundingClientRect().top - drag.shift
    }
    drag.shift = wanted - layoutTop
    card.style.transform = 'translateY(' + drag.shift + 'px)'
    drag.raf = requestAnimationFrame(tick)
  }

  function endDrag() {
    if (!drag) return
    var current = drag
    drag = null
    cancelAnimationFrame(current.raf)
    var card = current.card
    // settle into the slot
    card.style.transition = 'transform .16s ease'
    card.style.transform = ''
    setTimeout(function () {
      card.classList.remove('pk-dragging')
      card.style.transition = ''
      card.style.zIndex = ''
      cardEls().forEach(function (el) { el.style.transition = ''; el.style.transform = '' })
    }, 190)
    var now = orderOf()
    if (now.join(',') === current.before.join(',')) return
    request('POST', api('/ponds/' + pondId + '/kanban/order'), { ids: now.map(Number) }).then(function () { changed = true }).catch(function (error) {
      say(error.message || 'Urutan gagal disimpan.', true)
      reload()
    })
  }
  board.addEventListener('pointerup', endDrag)
  board.addEventListener('pointercancel', endDrag)
  board.addEventListener('lostpointercapture', endDrag)

  // ---- page hooks ----------------------------------------------------------------------------------------------------------------------------
  window.addEventListener('pond-detail-open', function (event) { changed = false; pondList = null; load(event.detail.id) })
  if (detailModal) {
    detailModal.addEventListener('hide.bs.modal', flush)
    detailModal.addEventListener('hidden.bs.modal', function () {
      if (changed) window.dispatchEvent(new CustomEvent('pond-kanban-changed'))
      changed = false
      pondId = null
    })
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pondKanbanBoot)
else pondKanbanBoot()
