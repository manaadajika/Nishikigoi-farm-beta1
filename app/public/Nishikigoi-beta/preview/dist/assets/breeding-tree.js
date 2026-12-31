// Breeding Tree: a vertical tree of the breeding sessions (session, then Indukan Female and Indukan Male),
// inline rename of the session name and of each male's own session name, a zoomable 2:3 fish preview, and
// mass entry of new session rows. Sessions start folded and open when their head is clicked.
// Used by farm-breeding through the floating action dock.
//
//   KoiBreedingTree.open({
//     apiUrl: '/api',
//     getItems: function () { return breedingItems },
//     reload: function () { return keepScroll(function () { return loadBreeding(true) }) },
//     canEdit: function () { return Boolean(window.KoiAuth && window.KoiAuth.canAccess('farm-operate')) }
//   })
;(function () {
  'use strict'

  var STYLE_ID = 'koi-btree-style'
  var current = null

  var STATUS = {
    planning: { label: 'Planning', cls: 'bg-secondary-lt' },
    proses: { label: 'Proses', cls: 'bg-blue-lt' },
    completed: { label: 'Completed', cls: 'bg-teal-lt' },
    failed: { label: 'Failed', cls: 'bg-red-lt' }
  }

  var METHOD = {
    alami: { label: 'Alami', cls: 'bg-green-lt' },
    stripping: { label: 'Stripping', cls: 'bg-orange-lt' }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    })
  }

  function text(value) {
    return value == null ? '' : String(value).trim()
  }

  function pick() {
    for (var i = 0; i < arguments.length; i++) {
      var value = arguments[i]
      if (value === null || value === undefined || value === false || value === true) continue
      if (String(value).trim() !== '') return value
    }
    return ''
  }

  function thumbUrl(url, width) {
    if (window.KoiPicker && typeof window.KoiPicker.thumbUrl === 'function') return window.KoiPicker.thumbUrl(url, width)
    var match = /^\/api\/uploads\/(.+)$/.exec(String(url || ''))
    return match ? '/api/thumb/' + width + '/' + match[1] : url
  }

  function formatDate(value) {
    if (!value) return '-'
    if (window.KoiAuth && typeof window.KoiAuth.formatDate === 'function') return window.KoiAuth.formatDate(value)
    return String(value).slice(0, 10)
  }

  function sizeText(value) {
    if (value === null || value === undefined || value === '') return ''
    var number = Number(value)
    if (!isFinite(number) || number <= 0) return ''
    return number.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' cm'
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return
    var style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = [
      '.koi-btree-overlay{position:fixed;inset:0;z-index:4800;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(2,6,23,.72)}',
      '.koi-btree{width:min(1120px,100%);height:min(92vh,940px);max-height:calc(100vh - 24px);display:flex;flex-direction:column;background:var(--tblr-bg-surface,#fff);color:var(--tblr-body-color,#1d273b);border:1px solid var(--tblr-border-color,#dce1e7);border-radius:12px;box-shadow:0 24px 60px rgba(0,0,0,.45);overflow:hidden}',
      '.koi-btree [hidden]{display:none!important}',
      '.koi-btree-head{display:flex;flex-direction:column;gap:10px;padding:14px 16px 12px;border-bottom:1px solid var(--tblr-border-color,#dce1e7);background:var(--tblr-bg-surface,#fff)}',
      '.koi-btree-head-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}',
      '.koi-btree-title-wrap{min-width:0;flex:1 1 auto}',
      '.koi-btree-title{margin:0;font-size:1.05rem;line-height:1.25;font-weight:700}',
      '.koi-btree-sub{font-size:.78rem;line-height:1.45;color:var(--tblr-secondary,#6c7a91);margin-top:3px;max-width:960px}',
      '.koi-btree-head .btn-close{flex:0 0 auto;margin-top:2px}',
      '.koi-btree-readonly{font-weight:600}',
      '.koi-btree-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%}',
      '.koi-btree-search{flex:1 1 280px;min-width:0;max-width:560px;margin-right:auto}',
      '.koi-btree-search input{width:100%}',
      '.koi-btree-body{flex:1 1 auto;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 16px 20px;background:var(--tblr-bg-surface-secondary,#f6f8fb)}',
      '.koi-btree-count{font-size:.78rem;margin-bottom:8px}',
      '.koi-btree-list{display:flex;flex-direction:column;gap:12px}',
      '.koi-btree-session{background:var(--tblr-bg-surface,#fff);border:1px solid var(--tblr-border-color,#dce1e7);border-left:4px solid var(--tblr-primary,#206bc4);border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.05)}',
      '.koi-btree-session-head{display:flex;align-items:flex-start;gap:10px;padding:11px 12px;cursor:pointer;user-select:none;background:var(--tblr-bg-surface,#fff)}',
      '.koi-btree-session-head:focus-visible{outline:2px solid var(--tblr-primary,#206bc4);outline-offset:-2px}',
      '.koi-btree-session-main{min-width:0;flex:1 1 auto}',
      '.koi-btree-chevron{flex:0 0 auto;margin:2px 2px 0 0;font-size:.85rem;line-height:1;color:var(--tblr-secondary,#6c7a91);transition:transform .15s ease}',
      '.koi-btree-session.is-open .koi-btree-chevron{transform:rotate(180deg)}',
      '.koi-btree-session-body{border-top:1px solid var(--tblr-border-color,#dce1e7);padding:10px 12px 12px;background:var(--tblr-bg-surface,#fff)}',
      '.koi-btree-session-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.koi-btree-batch{font-size:1rem;font-weight:700;letter-spacing:.01em}',
      '.koi-btree-session-name{margin-top:5px;font-weight:600;word-break:break-word}',
      '.koi-btree-branches{margin:0;padding-left:12px;border-left:2px solid var(--tblr-border-color,#dce1e7);display:flex;flex-direction:column;gap:12px}',
      '.koi-btree-branch{position:relative;min-width:0}',
      '.koi-btree-branch::before{content:"";position:absolute;left:-12px;top:11px;width:10px;height:2px;background:var(--tblr-border-color,#dce1e7)}',
      '.koi-btree-branch-label{display:block;margin-bottom:6px;font-size:.68rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--tblr-primary,#206bc4)}',
      '.koi-btree-fish-list{display:flex;flex-direction:column;gap:8px}',
      '.koi-btree-card{display:flex;align-items:flex-start;gap:10px;padding:8px;background:var(--tblr-bg-surface,#fff);border:1px solid var(--tblr-border-color,#dce1e7);border-radius:10px;min-width:0}',
      '.koi-btree-photo{position:relative;flex:0 0 auto;width:84px;height:126px;aspect-ratio:2/3;padding:0;border:1px solid var(--tblr-border-color,#dce1e7);border-radius:8px;overflow:hidden;background:var(--tblr-bg-surface-secondary,#eef2f7);color:var(--tblr-secondary,#6c7a91);display:flex;align-items:center;justify-content:center;box-sizing:border-box}',
      'button.koi-btree-photo{cursor:zoom-in}',
      '.koi-btree-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}',
      '.koi-btree-photo-empty{flex-direction:column;gap:2px;font-size:.64rem;text-align:center;padding:4px}',
      '.koi-btree-photo-empty strong{font-size:.7rem;word-break:break-all}',
      '.koi-btree-zoom-hint{position:absolute;right:3px;bottom:3px;background:rgba(15,23,42,.72);color:#fff;font-size:.6rem;line-height:1.15;padding:2px 5px;border-radius:4px;pointer-events:none}',
      '.koi-btree-head-females{flex:0 0 auto;display:flex;gap:6px}',
      '.koi-btree-head-photo{position:relative;width:54px;height:81px;aspect-ratio:2/3;padding:0;border:1px solid var(--tblr-border-color,#dce1e7);border-radius:8px;overflow:hidden;background:var(--tblr-bg-surface-secondary,#eef2f7);color:var(--tblr-secondary,#6c7a91);display:flex;align-items:center;justify-content:center;box-sizing:border-box}',
      'button.koi-btree-head-photo{cursor:zoom-in}',
      '.koi-btree-head-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}',
      '@media (max-width:640px){.koi-btree-head-photo{width:44px;height:66px}}',
      '.koi-btree-info{min-width:0;flex:1 1 auto}',
      '.koi-btree-fish-code{font-weight:700;font-size:.86rem;word-break:break-word}',
      '.koi-btree-fish-name{font-size:.79rem;margin-top:1px;word-break:break-word}',
      '.koi-btree-meta{display:flex;flex-direction:column;gap:2px;margin:6px 0 0;font-size:.73rem}',
      '.koi-btree-meta div{display:flex;gap:6px;min-width:0}',
      '.koi-btree-meta dt{flex:0 0 64px;font-weight:500;color:var(--tblr-secondary,#6c7a91);font-size:.65rem;text-transform:uppercase;letter-spacing:.02em}',
      '.koi-btree-meta dd{margin:0;min-width:0;word-break:break-word}',
      '.koi-btree-rename{margin-top:8px;display:flex;flex-direction:column;gap:3px}',
      '.koi-btree-rename-label{font-size:.69rem;font-weight:600;color:var(--tblr-secondary,#6c7a91)}',
      '.koi-btree-rename-row{display:flex;align-items:center;gap:6px}',
      '.koi-btree-rename-row input{min-width:0;flex:1 1 auto}',
      '.koi-btree-rename-row .btn{flex:0 0 auto}',
      '.koi-btree-error{font-size:.71rem;line-height:1.3;color:var(--tblr-danger,#d63939)}',
      '.koi-btree-error:empty{display:none}',
      '.koi-btree-rename-readonly{font-size:.72rem;margin-top:6px;color:var(--tblr-secondary,#6c7a91)}',
      '.koi-btree-none{font-size:.78rem;color:var(--tblr-secondary,#6c7a91);padding:8px 10px;border:1px dashed var(--tblr-border-color,#dce1e7);border-radius:8px}',
      '.koi-btree-empty{text-align:center;color:var(--tblr-secondary,#6c7a91);padding:26px 12px;font-size:.86rem}',
      '.koi-btree-mass{background:var(--tblr-bg-surface,#fff);border:1px solid var(--tblr-border-color,#dce1e7);border-radius:12px;padding:12px;margin-bottom:14px}',
      '.koi-btree-mass h6{margin:0 0 4px;font-size:.9rem;font-weight:700}',
      '.koi-btree-mass-help{font-size:.76rem;line-height:1.45;color:var(--tblr-secondary,#6c7a91)}',
      '.koi-btree-mass-format{display:block;white-space:pre-wrap;word-break:break-word;background:var(--tblr-bg-surface-secondary,#f6f8fb);border:1px solid var(--tblr-border-color,#dce1e7);border-radius:6px;padding:6px 8px;margin:5px 0;color:var(--tblr-body-color,#1d273b);font-size:.75rem}',
      '.koi-btree-mass textarea{width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.8rem;margin-top:8px}',
      '.koi-btree-mass-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px}',
      '.koi-btree-results{display:flex;flex-direction:column;gap:4px;margin-top:8px;max-height:170px;overflow:auto}',
      '.koi-btree-result{display:flex;flex-wrap:wrap;gap:4px 8px;font-size:.74rem;line-height:1.35;padding:4px 8px;border-radius:6px;background:var(--tblr-bg-surface-secondary,#f6f8fb)}',
      '.koi-btree-result.is-ok{color:#2fb344}',
      '.koi-btree-result.is-error{color:var(--tblr-danger,#d63939)}',
      '.koi-btree-result.is-saving,.koi-btree-result.is-pending{color:var(--tblr-secondary,#6c7a91)}',
      '@media (max-width:640px){.koi-btree-overlay{padding:0}.koi-btree{width:100%;height:100%;max-height:none;border-radius:0;border-left:0;border-right:0}.koi-btree-head{padding:10px 12px;gap:9px}.koi-btree-sub{font-size:.76rem}.koi-btree-body{padding:10px 12px 18px}.koi-btree-tools{gap:6px;justify-content:flex-start}.koi-btree-search{max-width:none;flex-basis:100%;margin-right:0}.koi-btree-session-head{padding:10px}.koi-btree-session-body{padding:9px 10px 10px}.koi-btree-branches{padding-left:9px}.koi-btree-branch::before{left:-9px;width:7px}.koi-btree-card{padding:7px;gap:8px}.koi-btree-photo{width:72px;height:108px}}'
    ].join('\n')
    document.head.appendChild(style)
  }

  // ---- fish data (from KoiPicker.cache, with the list's joined columns as fallback) ----

  function rawEntries(value) {
    var parsed = value
    if (typeof value === 'string') {
      try { parsed = JSON.parse(value) } catch (error) { parsed = [] }
    }
    if (!Array.isArray(parsed)) return []
    var out = []
    parsed.forEach(function (entry) {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) out.push(Object.assign({}, entry))
    })
    return out
  }

  function primaryLabel(item, role) {
    var prefix = role === 'female' ? 'female' : 'male'
    return [item[prefix + '_koi_code'], item[prefix + '_koi_name']].filter(Boolean).join(' - ')
  }

  function entriesOf(item, role) {
    var prefix = role === 'female' ? 'female' : 'male'
    var entries = rawEntries(item[prefix + '_parent_entries'])
    if (entries.length) return entries
    if (item[prefix + '_koi_id']) {
      return [{ koi_id: String(item[prefix + '_koi_id']), label: primaryLabel(item, role), notes: '' }]
    }
    return []
  }

  function parseLabel(label) {
    var value = text(label)
    if (!value) return { code: '', name: '' }
    var at = value.indexOf(' - ')
    if (at > 0) return { code: value.slice(0, at), name: value.slice(at + 3) }
    return { code: value, name: '' }
  }

  function fishModel(item, entry, role) {
    var id = entry && entry.koi_id != null ? String(entry.koi_id) : ''
    var cache = (window.KoiPicker && window.KoiPicker.cache) || {}
    var row = id ? cache[id] : null
    var parent = item && item.parent_koi && id ? item.parent_koi[id] : null
    var prefix = role === 'female' ? 'female' : 'male'
    var primary = Boolean(id) && String(item[prefix + '_koi_id'] || '') === id
    var parsed = parseLabel(entry && entry.label)
    var code = pick(row && row.code, parent && parent.code, primary ? item[prefix + '_koi_code'] : '', parsed.code)
    var name = pick(row && row.name, primary ? item[prefix + '_koi_name'] : '', parsed.name && (!parsed.code || parsed.code === code) ? parsed.name : '')
    var variety = pick(row && row.variety, primary ? item[prefix + '_koi_variety'] : '')
    var bloodline = pick(row && row.bloodline, primary ? item[prefix + '_koi_bloodline'] : '')
    var farmName = pick(row && row.farm_name)
    var image = pick(row && row.image_url, parent && parent.image_url, primary ? item[prefix + '_koi_image_url'] : '')
    var size = row ? pick(row.current_length_cm, row.latest_length_cm) : ''
    return {
      id: id,
      code: text(code),
      name: text(name),
      variety: text(variety),
      bloodline: text(bloodline),
      farm_name: text(farmName),
      image: text(image),
      size: size === '' ? '' : size,
      pond_name: text(row && row.pond_name),
      gender: text(row && row.gender) || (role === 'female' ? 'female' : 'male'),
      label: text(entry && entry.label)
    }
  }

  function sessionModel(item) {
    var females = entriesOf(item, 'female').map(function (entry) {
      return { entry: entry, fish: fishModel(item, entry, 'female') }
    })
    var males = entriesOf(item, 'male').map(function (entry, index) {
      return { entry: entry, index: index, fish: fishModel(item, entry, 'male') }
    })
    var status = STATUS[item.status] || { label: text(item.status) || '-', cls: 'bg-secondary-lt' }
    return {
      item: item,
      id: String(item.id),
      batchCode: text(item.batch_code) || '-',
      sessionName: text(item.session_name),
      sessionNameRaw: item.session_name == null ? '' : String(item.session_name),
      date: formatDate(item.spawning_started_at || item.breeding_date),
      status: status,
      method: METHOD[text(item.spawning_method).toLowerCase()] || { label: text(item.spawning_method) || '-', cls: 'bg-secondary-lt' },
      females: females,
      males: males
    }
  }

  function parentIds(items) {
    var seen = {}
    var ids = []
    items.forEach(function (item) {
      if (!item) return
      var list = [item.female_koi_id, item.male_koi_id]
      entriesOf(item, 'female').forEach(function (entry) { list.push(entry.koi_id) })
      entriesOf(item, 'male').forEach(function (entry) { list.push(entry.koi_id) })
      list.forEach(function (raw) {
        var id = raw == null ? '' : String(raw).trim()
        if (id && !seen[id]) { seen[id] = true; ids.push(id) }
      })
    })
    return ids
  }

  // ---- markup ----

  function fishCardHtml(maleOrFemale, options) {
    var state = current
    var fish = maleOrFemale.fish
    var code = fish.code || (fish.id ? 'ID ' + fish.id : (fish.label || '-'))
    var title = [fish.code || code, fish.name].filter(Boolean).join(' - ')
    var photo
    if (fish.image) {
      photo = '<button type="button" class="koi-btree-photo" data-btree-zoom-session="' + escapeHtml(options.sessionId) + '" data-btree-zoom-role="' + options.role + '" data-btree-zoom-index="' + options.index + '" title="Klik untuk memperbesar foto" aria-label="Perbesar foto ' + escapeHtml(title) + '">' +
        '<img src="' + escapeHtml(thumbUrl(fish.image, 240)) + '" alt="' + escapeHtml(title) + '" loading="lazy" decoding="async">' +
        '<span class="koi-btree-zoom-hint">Zoom</span>' +
      '</button>'
    } else {
      photo = '<div class="koi-btree-photo koi-btree-photo-empty"><strong>' + escapeHtml(fish.code || (fish.id ? 'ID ' + fish.id : '-')) + '</strong><span>Tanpa foto</span></div>'
    }
    var meta = '<dl class="koi-btree-meta">' +
      '<div><dt>Varietas</dt><dd>' + escapeHtml(fish.variety || '-') + '</dd></div>' +
      '<div><dt>Bloodline</dt><dd>' + escapeHtml(fish.bloodline || '-') + '</dd></div>' +
      '<div><dt>Ternakan</dt><dd>' + escapeHtml(fish.farm_name || '-') + '</dd></div>' +
    '</dl>'
    var nameHtml = fish.name ? '<div class="koi-btree-fish-name">' + escapeHtml(fish.name) + '</div>' : ''
    var renameHtml = ''
    if (options.rename) {
      if (state.editable) {
        var key = 'male:' + options.sessionId + ':' + maleOrFemale.index
        var original = text(maleOrFemale.entry.session_name)
        var value = Object.prototype.hasOwnProperty.call(state.drafts, key) ? state.drafts[key] : (maleOrFemale.entry.session_name == null ? '' : String(maleOrFemale.entry.session_name))
        var placeholder = options.sessionName ? 'Kosong = ' + options.sessionName : 'Nama sesi khusus male'
        renameHtml = '<div class="koi-btree-rename" data-btree-rename="' + escapeHtml(key) + '">' +
          '<label class="koi-btree-rename-label" for="btree-male-' + escapeHtml(options.sessionId) + '-' + maleOrFemale.index + '">Nama sesi khusus male ini</label>' +
          '<div class="koi-btree-rename-row">' +
            '<input id="btree-male-' + escapeHtml(options.sessionId) + '-' + maleOrFemale.index + '" type="text" class="form-control form-control-sm" data-btree-input="' + escapeHtml(key) + '" value="' + escapeHtml(value) + '" placeholder="' + escapeHtml(placeholder) + '" autocomplete="off">' +
            '<button type="button" class="btn btn-sm btn-outline-primary" data-btree-copy="' + escapeHtml(key) + '" title="Salin: kode batch - nama sesi khusus male (atau nama sesi bila kosong)" aria-label="Salin nama sesi khusus male">⧉</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-btree-save="' + escapeHtml(key) + '"' + (text(value) === original ? ' disabled' : '') + '>Simpan</button>' +
          '</div>' +
          '<div class="koi-btree-error" data-btree-error></div>' +
        '</div>'
      } else if (text(maleOrFemale.entry.session_name)) {
        renameHtml = '<div class="koi-btree-rename-readonly"><strong>Nama sesi khusus male:</strong> ' + escapeHtml(text(maleOrFemale.entry.session_name)) + '</div>'
      }
    }
    return '<div class="koi-btree-card">' +
      photo +
      '<div class="koi-btree-info">' +
        '<div class="koi-btree-fish-code">' + escapeHtml(code) + '</div>' +
        nameHtml + meta + renameHtml +
      '</div>' +
    '</div>'
  }

  function sessionHtml(model) {
    var state = current
    var isOpen = Boolean(state.openSessions && state.openSessions[model.id])
    var nameBlock
    if (state.editable) {
      var key = 'session:' + model.id
      var original = text(model.item.session_name)
      var value = Object.prototype.hasOwnProperty.call(state.drafts, key) ? state.drafts[key] : model.sessionNameRaw
      nameBlock = '<div class="koi-btree-rename" data-btree-rename="' + escapeHtml(key) + '">' +
        '<label class="koi-btree-rename-label" for="btree-session-' + escapeHtml(model.id) + '">Nama sesi</label>' +
        '<div class="koi-btree-rename-row">' +
          '<input id="btree-session-' + escapeHtml(model.id) + '" type="text" class="form-control form-control-sm" data-btree-input="' + escapeHtml(key) + '" value="' + escapeHtml(value) + '" placeholder="Nama sesi" autocomplete="off">' +
          '<button type="button" class="btn btn-sm btn-outline-primary" data-btree-copy="' + escapeHtml(key) + '" title="Salin: kode batch - nama sesi" aria-label="Salin nama sesi">⧉</button>' +
          '<button type="button" class="btn btn-sm btn-primary" data-btree-save="' + escapeHtml(key) + '"' + (text(value) === original ? ' disabled' : '') + '>Simpan</button>' +
        '</div>' +
        '<div class="koi-btree-error" data-btree-error></div>' +
      '</div>'
    } else {
      nameBlock = '<div class="koi-btree-session-name">' + escapeHtml(model.sessionName || '(Tanpa nama sesi)') + '</div>'
    }
    var haystack = [
      model.item.batch_code, model.item.session_name, model.item.breeding_date,
      model.item.spawning_started_at, model.item.status, model.item.notes,
      model.method.label, model.item.spawning_method
    ]
    model.females.forEach(function (female) {
      haystack.push(female.fish.code, female.fish.name, female.fish.variety, female.fish.bloodline, female.fish.farm_name, female.fish.label)
    })
    model.males.forEach(function (male) {
      haystack.push(male.fish.code, male.fish.name, male.fish.variety, male.fish.bloodline, male.fish.farm_name, male.fish.label, male.entry.session_name)
    })
    var search = haystack.filter(function (value) {
      return value !== null && value !== undefined && String(value).trim() !== ''
    }).join(' ').toLowerCase()
    var femalePreviewHtml = '<div class="koi-btree-head-females">' + (model.females.length
      ? model.females.map(function (female, index) {
          var fish = female.fish
          var title = [fish.code, fish.name].filter(Boolean).join(' - ')
          if (fish.image) {
            return '<button type="button" class="koi-btree-head-photo" data-btree-zoom-session="' + escapeHtml(model.id) + '" data-btree-zoom-role="female" data-btree-zoom-index="' + index + '" title="Indukan Female ' + escapeHtml(title) + ' — klik untuk memperbesar" aria-label="Perbesar foto indukan Female ' + escapeHtml(title) + '">' +
              '<img src="' + escapeHtml(thumbUrl(fish.image, 240)) + '" alt="' + escapeHtml(title) + '" loading="lazy" decoding="async">' +
            '</button>'
          }
          return '<div class="koi-btree-head-photo koi-btree-photo-empty"><strong>' + escapeHtml(fish.code || (fish.id ? 'ID ' + fish.id : '-')) + '</strong><span>Female<br>Tanpa foto</span></div>'
        }).join('')
      : '<div class="koi-btree-head-photo koi-btree-photo-empty"><span>Female<br>Belum ada</span></div>') + '</div>'
    var femaleCards = model.females.length
      ? model.females.map(function (female, index) {
          return fishCardHtml(female, { sessionId: model.id, role: 'female', index: index, rename: false, sessionName: model.sessionName })
        }).join('')
      : '<div class="koi-btree-none">Belum ada indukan Female.</div>'
    var maleCards = model.males.length
      ? model.males.map(function (male) {
          return fishCardHtml(male, { sessionId: model.id, role: 'male', index: male.index, rename: true, sessionName: model.sessionName })
        }).join('')
      : '<div class="koi-btree-none">Belum ada indukan Male.</div>'
    return '<article class="koi-btree-session' + (isOpen ? ' is-open' : '') + '" data-btree-session="' + escapeHtml(model.id) + '" data-btree-search="' + escapeHtml(search) + '">' +
      '<div class="koi-btree-session-head" data-btree-session-toggle role="button" tabindex="0" aria-expanded="' + (isOpen ? 'true' : 'false') + '" aria-controls="btree-session-body-' + escapeHtml(model.id) + '" title="Klik untuk menampilkan atau menyembunyikan isi sesi">' +
        femalePreviewHtml +
        '<div class="koi-btree-session-main">' +
          '<div class="koi-btree-session-top">' +
            '<span class="koi-btree-batch">' + escapeHtml(model.batchCode) + '</span>' +
            '<span class="badge ' + model.status.cls + '">' + escapeHtml(model.status.label) + '</span>' +
            '<span class="badge ' + model.method.cls + '" title="Tipe breeding">' + escapeHtml(model.method.label) + '</span>' +
            '<span class="small text-secondary">Awal Pijah: ' + escapeHtml(model.date) + '</span>' +
          '</div>' +
          nameBlock +
        '</div>' +
        '<span class="koi-btree-chevron" aria-hidden="true">▾</span>' +
      '</div>' +
      '<div class="koi-btree-session-body" id="btree-session-body-' + escapeHtml(model.id) + '" data-btree-session-body' + (isOpen ? '' : ' hidden') + '>' +
        '<div class="koi-btree-branches">' +
          '<div class="koi-btree-branch">' +
            '<span class="koi-btree-branch-label">Indukan Female (' + model.females.length + ')</span>' +
            '<div class="koi-btree-fish-list">' + femaleCards + '</div>' +
          '</div>' +
          '<div class="koi-btree-branch">' +
            '<span class="koi-btree-branch-label">Indukan Male (' + model.males.length + ')</span>' +
            '<div class="koi-btree-fish-list">' + maleCards + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</article>'
  }

  function massPanelHtml() {
    return '<div class="koi-btree-mass" data-btree-mass-panel hidden>' +
      '<h6>Entri Massal Sesi Breeding</h6>' +
      '<div class="koi-btree-mass-help">' +
        '<div>Satu baris untuk satu sesi. Kolom dipisah tanda <code>|</code>:</div>' +
        '<span class="koi-btree-mass-format">Kode Batch (opsional) | Nama Sesi | Tanggal Awal Pijah (YYYY-MM-DD) | Female (kode/ID) | Male (pisahkan koma)</span>' +
        '<div>Contoh: <code>BR261201 | Kohaku Desember | 2026-12-01 | 26J1WD | 265KHV, 262QTM = Jantan Juara</code></div>' +
        '<div>Nama sesi khusus male ditulis setelah tanda <code>=</code>. Kode batch yang dikosongkan dibuat otomatis. Baris kosong atau diawali <code>#</code> diabaikan. Tekan Ctrl+Enter untuk menyimpan.</div>' +
      '</div>' +
      '<textarea class="form-control" rows="5" data-btree-mass-input spellcheck="false" placeholder="BR261201 | Kohaku Desember | 2026-12-01 | 26J1WD | 265KHV, 262QTM"></textarea>' +
      '<div class="koi-btree-mass-actions">' +
        '<button type="button" class="btn btn-sm btn-primary" data-btree-mass-submit>Simpan Sesi</button>' +
        '<span class="small text-secondary" data-btree-mass-progress></span>' +
      '</div>' +
      '<div class="koi-btree-results" data-btree-mass-results></div>' +
    '</div>'
  }

  // ---- mass entry parser & save ----

  function isValidIsoDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    var parts = value.split('-')
    var year = Number(parts[0])
    var month = Number(parts[1])
    var day = Number(parts[2])
    var date = new Date(Date.UTC(year, month - 1, day))
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  }

  function parseMassText(value) {
    var rows = []
    String(value == null ? '' : value).split(/\r?\n/).forEach(function (rawLine, index) {
      var line = rawLine.trim()
      if (!line || line.charAt(0) === '#') return
      if (/^kode\s+batch\b/i.test(line)) return
      var parts = line.split('|').map(function (part) { return part.trim() })
      var row = { line: index + 1, raw: line, batchCode: '', sessionName: '', date: '', femaleToken: '', males: [], error: '' }
      rows.push(row)
      if (parts.length !== 5) {
        row.error = parts.length < 5
          ? 'Format harus 5 kolom dipisah tanda | (Kode Batch | Nama Sesi | Tanggal Awal Pijah | Female | Male)'
          : 'Terlalu banyak tanda | (hanya 5 kolom yang dipakai)'
        return
      }
      row.batchCode = parts[0] === '-' || parts[0] === '–' ? '' : parts[0]
      row.sessionName = parts[1]
      row.date = parts[2]
      if (!row.sessionName) { row.error = 'Nama Sesi wajib diisi'; return }
      if (!isValidIsoDate(row.date)) { row.error = 'Tanggal Awal Pijah harus format YYYY-MM-DD dan tanggalnya valid'; return }
      var femaleTokens = parts[3].split(/[,;]+/).map(function (item) { return item.trim() }).filter(Boolean)
      if (femaleTokens.length !== 1) {
        row.error = femaleTokens.length ? 'Isi satu kode/ID Female saja' : 'Kode/ID Female wajib diisi'
        return
      }
      row.femaleToken = femaleTokens[0]
      var maleSpecs = parts[4].split(',').map(function (item) { return item.trim() }).filter(Boolean)
      if (!maleSpecs.length) { row.error = 'Minimal satu kode/ID Male wajib diisi'; return }
      for (var i = 0; i < maleSpecs.length; i++) {
        var spec = maleSpecs[i]
        var eq = spec.indexOf('=')
        var token = (eq >= 0 ? spec.slice(0, eq) : spec).trim()
        var sessionName = eq >= 0 ? spec.slice(eq + 1).trim() : ''
        if (!token) { row.error = 'Kode/ID Male ke-' + (i + 1) + ' kosong'; row.males = []; return }
        row.males.push({ token: token, sessionName: sessionName })
      }
    })
    return rows
  }

  function resolveFishTokens(tokens) {
    var unique = []
    var seen = {}
    tokens.forEach(function (raw) {
      var token = String(raw == null ? '' : raw).trim()
      if (token && !seen[token]) { seen[token] = true; unique.push(token) }
    })
    var found = {}
    if (!unique.length) return Promise.resolve(found)
    var picker = window.KoiPicker || {}
    var byCodePromise = typeof picker.byCodes === 'function'
      ? Promise.resolve(picker.byCodes(unique, { scope: 'all' })).catch(function () { return [] })
      : Promise.resolve([])
    return byCodePromise.then(function (rows) {
      var byCode = {}
      var byId = {}
      ;(rows || []).forEach(function (row) {
        if (!row) return
        if (row.code != null) byCode[String(row.code).trim().toLowerCase()] = row
        if (row.id != null) byId[String(row.id)] = row
      })
      var missingIds = []
      unique.forEach(function (token) {
        var row = byCode[token.toLowerCase()] || byId[token]
        if (row) found[token] = row
        else if (/^\d+$/.test(token)) missingIds.push(token)
      })
      if (!missingIds.length || typeof picker.byIds !== 'function') return found
      return Promise.resolve(picker.byIds(missingIds, { scope: 'all' })).catch(function () { return [] }).then(function (idRows) {
        ;(idRows || []).forEach(function (row) { if (row && row.id != null) byId[String(row.id)] = row })
        missingIds.forEach(function (token) { if (byId[token]) found[token] = byId[token] })
        return found
      })
    })
  }

  function makeParentEntry(koi, sessionName) {
    var entry = {
      koi_id: String(koi.id),
      label: [koi.code || ('ID ' + koi.id), koi.name].filter(Boolean).join(' - ') || 'Tanpa nama',
      length_cm: koi.current_length_cm !== null && koi.current_length_cm !== undefined ? koi.current_length_cm : '',
      notes: ''
    }
    if (sessionName) entry.session_name = sessionName
    return entry
  }

  // ---- actions inside an open tree ----

  function updateSaveState(input) {
    var state = current
    if (!state || !input) return
    var key = input.getAttribute('data-btree-input')
    var row = input.closest('[data-btree-rename]')
    var button = row ? row.querySelector('[data-btree-save]') : null
    if (!button) return
    var original = Object.prototype.hasOwnProperty.call(state.originalValues, key) ? state.originalValues[key] : ''
    button.disabled = text(input.value) === original
  }

  function setSessionOpen(section, open) {
    if (!section) return
    section.classList.toggle('is-open', Boolean(open))
    var head = section.querySelector('[data-btree-session-toggle]')
    if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false')
    var body = section.querySelector('[data-btree-session-body]')
    if (body) body.hidden = !open
  }

  function toggleSession(section) {
    var state = current
    if (!state || !section) return
    var id = section.getAttribute('data-btree-session')
    if (!id) return
    var body = section.querySelector('[data-btree-session-body]')
    var nextOpen = body ? body.hidden : !section.classList.contains('is-open')
    if (nextOpen) state.openSessions[id] = true
    else delete state.openSessions[id]
    setSessionOpen(section, nextOpen)
  }

  function applyFilter() {
    var state = current
    if (!state) return
    var keyword = text(state.searchInput && state.searchInput.value).toLowerCase()
    var nodes = state.list.querySelectorAll('[data-btree-session]')
    var visible = 0
    for (var i = 0; i < nodes.length; i++) {
      var haystack = nodes[i].getAttribute('data-btree-search') || ''
      var show = !keyword || haystack.indexOf(keyword) !== -1
      nodes[i].hidden = !show
      var id = nodes[i].getAttribute('data-btree-session')
      setSessionOpen(nodes[i], Boolean(keyword) || Boolean(id && state.openSessions[id]))
      if (show) visible++
    }
    var noResult = state.list.querySelector('[data-btree-noresult]')
    if (noResult) noResult.hidden = !keyword || visible > 0
    var total = nodes.length
    if (!total) state.countEl.textContent = ''
    else if (keyword) state.countEl.textContent = 'Menampilkan ' + visible + ' dari ' + total + ' sesi'
    else state.countEl.textContent = total + ' sesi breeding'
  }

  function renderList() {
    var state = current
    if (!state) return
    var items = state.options.getItems()
    if (!Array.isArray(items)) items = []
    state.items = items
    state.originalValues = {}
    var models = items.map(sessionModel)
    models.forEach(function (model) {
      state.originalValues['session:' + model.id] = text(model.item.session_name)
      model.males.forEach(function (male) {
        state.originalValues['male:' + model.id + ':' + male.index] = text(male.entry.session_name)
      })
    })
    state.models = models
    var scrollTop = state.body.scrollTop
    if (!models.length) {
      state.list.innerHTML = '<div class="koi-btree-empty">Belum ada sesi breeding.' + (state.editable ? ' Gunakan tombol <strong>Entri Massal</strong> untuk menambahkan beberapa sesi sekaligus.' : '') + '</div>'
    } else {
      state.list.innerHTML = '<div class="koi-btree-empty" data-btree-noresult hidden>Tidak ada sesi yang cocok dengan pencarian.</div>' + models.map(sessionHtml).join('')
    }
    applyFilter()
    state.body.scrollTop = scrollTop
  }

  function loadMissingFish() {
    var state = current
    if (!state) return Promise.resolve()
    var items = state.options.getItems()
    if (!Array.isArray(items)) return Promise.resolve()
    var cache = (window.KoiPicker && window.KoiPicker.cache) || {}
    var missing = parentIds(items).filter(function (id) { return !cache[id] })
    if (!missing.length || !window.KoiPicker || typeof window.KoiPicker.byIds !== 'function') return Promise.resolve()
    return Promise.resolve(window.KoiPicker.byIds(missing, { scope: 'all' })).then(function () {
      if (current === state) renderList()
    }, function () {})
  }

  function findItem(sessionId) {
    var state = current
    if (!state) return null
    var items = state.options.getItems()
    if (!Array.isArray(items)) return null
    for (var i = 0; i < items.length; i++) {
      if (String(items[i].id) === String(sessionId)) return items[i]
    }
    return null
  }

  function openZoom(sessionId, role, index) {
    var item = findItem(sessionId)
    if (!item) return
    var side = role === 'female' ? 'female' : 'male'
    var entry = entriesOf(item, side)[index]
    if (!entry) return
    var fish = fishModel(item, entry, side)
    if (!fish.image) return
    if (!window.KoiAuth || typeof window.KoiAuth.zoomPhoto !== 'function') return
    var title = [fish.code || (fish.id ? 'ID ' + fish.id : ''), fish.name].filter(Boolean).join(' - ') || 'Foto ikan'
    var lines = [
      'Varietas: ' + (fish.variety || '-'),
      'Bloodline: ' + (fish.bloodline || '-'),
      'Ternakan: ' + (fish.farm_name || '-')
    ]
    var genderLabel = fish.gender === 'female' ? 'Female' : fish.gender === 'male' ? 'Male' : (side === 'female' ? 'Female' : 'Male')
    lines.push('Sex: ' + genderLabel)
    var size = sizeText(fish.size)
    if (size) lines.push('Ukuran: ' + size)
    if (fish.pond_name) lines.push('Lokasi: ' + fish.pond_name)
    if (side === 'male' && text(entry.session_name)) lines.push('Nama sesi khusus male: ' + text(entry.session_name))
    window.KoiAuth.zoomPhoto(fish.image, title, lines)
  }

  function renameParts(key) {
    var parts = String(key || '').split(':')
    return { kind: parts[0], sessionId: parts[1], index: parts.length > 2 ? Number(parts[2]) : -1 }
  }

  // Copy button beside a rename field: the text is the batch code followed by the session name
  // ("BR260501 - Miyatora X Hiroi"), or for a male row its own session name when one is set
  // (an empty male name falls back to the session name, like the placeholder says).
  async function copySessionName(key, button) {
    var state = current
    if (!state) return
    var parts = renameParts(key)
    var item = findItem(parts.sessionId)
    if (!item) return
    var row = button.closest('[data-btree-rename]')
    var input = row ? row.querySelector('[data-btree-input]') : null
    var name = ''
    if (parts.kind === 'session') {
      name = text(input ? input.value : item.session_name)
    } else if (parts.kind === 'male') {
      var sessionName = text(item.session_name)
      name = text(input ? input.value : '') || sessionName
    }
    var copyText = text(item.batch_code) + (name ? ' - ' + name : '')
    var copied = false
    try {
      await navigator.clipboard.writeText(copyText)
      copied = true
    } catch (e) {
      var textarea = document.createElement('textarea')
      textarea.value = copyText
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try { copied = document.execCommand('copy') } catch (err) { copied = false }
      textarea.remove()
    }
    if (window.KoiToast) window.KoiToast.show(copied ? 'Nama sesi tersalin: ' + copyText : 'Nama sesi gagal disalin.')
  }

  async function saveRename(key, button) {
    var state = current
    if (!state || state.savingKey) return
    var parts = renameParts(key)
    if (parts.kind !== 'session' && parts.kind !== 'male') return
    var row = button.closest('[data-btree-rename]')
    var input = row ? row.querySelector('[data-btree-input]') : null
    var errorEl = row ? row.querySelector('[data-btree-error]') : null
    if (!input) return
    var newValue = text(input.value)
    var original = Object.prototype.hasOwnProperty.call(state.originalValues, key) ? state.originalValues[key] : ''
    if (newValue === original) { updateSaveState(input); return }
    var item = findItem(parts.sessionId)
    if (!item) {
      if (errorEl) errorEl.textContent = 'Sesi tidak ditemukan. Muat ulang data lalu coba lagi.'
      return
    }
    var payload = {}
    if (parts.kind === 'session') {
      payload.session_name = newValue
    } else {
      var entries = entriesOf(item, 'male')
      var target = entries[parts.index]
      if (!target) {
        if (errorEl) errorEl.textContent = 'Data male tidak ditemukan.'
        return
      }
      var next = Object.assign({}, target)
      if (newValue === '') delete next.session_name
      else next.session_name = newValue
      entries[parts.index] = next
      payload.male_parent_entries = entries
    }
    state.savingKey = key
    if (errorEl) errorEl.textContent = ''
    var previousLabel = button.textContent
    button.disabled = true
    button.textContent = 'Menyimpan...'
    input.disabled = true
    try {
      var response = await fetch(state.apiUrl + '/breeding/' + encodeURIComponent(parts.sessionId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      var result = await response.json().catch(function () { return {} })
      if (!response.ok) throw new Error(result.error || result.detail || 'Nama sesi gagal disimpan')
      delete state.drafts[key]
      state.originalValues[key] = newValue
      if (window.KoiToast) window.KoiToast.show('Nama sesi tersimpan')
      try { await state.options.reload() } catch (error) {}
      if (current === state) {
        renderList()
        loadMissingFish()
      }
    } catch (error) {
      if (current === state) {
        if (errorEl) errorEl.textContent = error && error.message ? error.message : 'Nama sesi gagal disimpan'
        if (input.isConnected) input.disabled = false
        if (button.isConnected) button.textContent = previousLabel
        if (window.KoiToast) window.KoiToast.show('Nama sesi gagal disimpan')
      }
    } finally {
      if (state.savingKey === key) state.savingKey = null
      if (button.isConnected) {
        if (button.textContent === 'Menyimpan...') button.textContent = previousLabel
        if (input.isConnected) {
          input.disabled = false
          updateSaveState(input)
        }
      }
    }
  }

  async function saveMassEntry() {
    var state = current
    if (!state || state.massBusy || !state.textarea) return
    var rows = parseMassText(state.textarea.value)
    var resultsEl = state.massResults
    if (!rows.length) {
      if (resultsEl) resultsEl.innerHTML = '<div class="koi-btree-result is-error"><strong>Belum ada baris</strong><span>Tulis satu sesi per baris sesuai format.</span></div>'
      return
    }
    state.massBusy = true
    if (state.massSubmit) state.massSubmit.disabled = true
    state.textarea.disabled = true
    var results = rows.map(function (row) {
      return { line: row.line, status: row.error ? 'error' : 'pending', message: row.error || 'Menunggu giliran' }
    })
    var renderResults = function () {
      if (!resultsEl) return
      resultsEl.innerHTML = results.map(function (result) {
        var cls = result.status === 'ok' ? 'is-ok' : result.status === 'error' ? 'is-error' : result.status === 'saving' ? 'is-saving' : 'is-pending'
        var statusText = result.status === 'ok' ? 'Berhasil' : result.status === 'error' ? 'Gagal' : result.status === 'saving' ? 'Menyimpan' : 'Menunggu'
        return '<div class="koi-btree-result ' + cls + '"><strong>Baris ' + result.line + ' · ' + statusText + '</strong><span>' + escapeHtml(result.message || '') + '</span></div>'
      }).join('')
    }
    var setProgress = function (value) { if (state.massProgress) state.massProgress.textContent = value }
    renderResults()
    var tokens = []
    rows.forEach(function (row) {
      if (row.error) return
      tokens.push(row.femaleToken)
      row.males.forEach(function (male) { tokens.push(male.token) })
    })
    setProgress('Memeriksa kode ikan...')
    var found = await resolveFishTokens(tokens).catch(function () { return {} })
    if (current !== state) { state.massBusy = false; return }
    var jobs = []
    rows.forEach(function (row, index) {
      var result = results[index]
      if (row.error) return
      var errors = []
      var female = found[row.femaleToken]
      if (!female) errors.push('Female ' + row.femaleToken + ' tidak ditemukan')
      var maleRows = []
      row.males.forEach(function (spec) {
        var koi = found[spec.token]
        if (!koi) errors.push('Male ' + spec.token + ' tidak ditemukan')
        else maleRows.push({ koi: koi, sessionName: spec.sessionName })
      })
      if (errors.length) {
        result.status = 'error'
        result.message = errors.join('; ')
        return
      }
      var payload = {
        batch_code: row.batchCode || '',
        session_name: row.sessionName,
        breeding_date: row.date,
        spawning_started_at: row.date,
        status: 'planning',
        spawning_method: 'alami',
        female_koi_id: female.id,
        male_koi_id: maleRows[0].koi.id,
        female_parent_entries: [makeParentEntry(female, '')],
        male_parent_entries: maleRows.map(function (entry) { return makeParentEntry(entry.koi, entry.sessionName) }),
        show_in_gallery: false
      }
      jobs.push({ index: index, row: row, payload: payload })
    })
    renderResults()
    var done = 0
    var okCount = 0
    var failCount = rows.length - jobs.length
    for (var i = 0; i < jobs.length; i++) {
      if (current !== state) break
      var job = jobs[i]
      var res = results[job.index]
      res.status = 'saving'
      res.message = 'Menyimpan...'
      renderResults()
      setProgress('Menyimpan ' + (done + 1) + ' dari ' + jobs.length + ' sesi...')
      try {
        var response = await fetch(state.apiUrl + '/breeding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(job.payload)
        })
        var data = await response.json().catch(function () { return {} })
        if (!response.ok) throw new Error(data.error || data.detail || 'Gagal menyimpan sesi')
        res.status = 'ok'
        res.message = 'Tersimpan' + (data && data.batch_code ? ' (' + data.batch_code + ')' : '')
        okCount++
      } catch (error) {
        res.status = 'error'
        res.message = error && error.message ? error.message : 'Gagal menyimpan sesi'
        failCount++
      }
      done++
      renderResults()
    }
    if (current === state) {
      var failedRows = rows.filter(function (row, index) { return results[index].status === 'error' })
      if (okCount > 0) {
        try { await state.options.reload() } catch (error) {}
        if (current === state) {
          renderList()
          loadMissingFish()
        }
      }
      if (current === state) {
        state.textarea.value = failedRows.map(function (row) { return row.raw }).join('\n')
        state.textarea.disabled = false
        if (state.massSubmit) state.massSubmit.disabled = false
        state.massBusy = false
        setProgress(okCount + ' berhasil, ' + failCount + ' gagal' + (failedRows.length ? ' — baris yang gagal masih ada di kotak teks.' : ''))
        if (okCount > 0 && window.KoiToast) window.KoiToast.show(okCount + ' sesi breeding ditambahkan')
      }
    } else {
      state.massBusy = false
    }
  }

  // ---- open / close ----

  function close() {
    var state = current
    if (!state) return
    current = null
    if (state.onKey) document.removeEventListener('keydown', state.onKey, true)
    if (state.overlay && state.overlay.parentNode) state.overlay.parentNode.removeChild(state.overlay)
    if (state.bodyOverflow !== null) document.body.style.overflow = state.bodyOverflow
  }

  function computeEditable(options) {
    try {
      var value = options.canEdit
      return typeof value === 'function' ? Boolean(value()) : Boolean(value)
    } catch (error) {
      return false
    }
  }

  function open(options) {
    options = options || {}
    if (current) close()
    injectStyles()
    var state = {
      options: options,
      apiUrl: String(options.apiUrl || '/api').replace(/\/+$/, ''),
      editable: computeEditable(options),
      drafts: {},
      originalValues: {},
      savingKey: null,
      massBusy: false,
      openSessions: {},
      models: [],
      items: [],
      closing: false
    }
    current = state
    var canEdit = state.editable
    var overlay = document.createElement('div')
    overlay.className = 'koi-btree-overlay'
    overlay.setAttribute('data-koi-btree-overlay', '')
    overlay.innerHTML =
      '<div class="koi-btree" role="dialog" aria-modal="true" aria-labelledby="koi-btree-title">' +
        '<div class="koi-btree-head">' +
          '<div class="koi-btree-head-top">' +
            '<div class="koi-btree-title-wrap">' +
              '<h5 class="koi-btree-title" id="koi-btree-title">Breeding Tree</h5>' +
              '<div class="koi-btree-sub">Bagan sesi breeding dengan indukan Female dan Male. Foto indukan Female tampil di kepala sesi; klik bagian sesi untuk menampilkan atau menyembunyikan isinya. Foto berukuran 2:3 dan dapat diklik untuk pratinjau zoom.' + (canEdit ? '' : ' <span class="koi-btree-readonly">Mode lihat saja.</span>') + '</div>' +
            '</div>' +
            '<button type="button" class="btn-close" data-btree-close aria-label="Tutup Breeding Tree"></button>' +
          '</div>' +
          '<div class="koi-btree-tools">' +
            '<div class="koi-btree-search"><input type="search" class="form-control form-control-sm" data-btree-search-input placeholder="Cari sesi, kode, nama, varietas..." aria-label="Cari di Breeding Tree" autocomplete="off"></div>' +
            (canEdit ? '<button type="button" class="btn btn-sm btn-primary" data-btree-mass-toggle aria-expanded="false">Entri Massal</button>' : '') +
            '<button type="button" class="btn btn-sm btn-outline-primary" data-btree-refresh title="Muat ulang data breeding">Muat ulang</button>' +
          '</div>' +
        '</div>' +
        '<div class="koi-btree-body" data-btree-body>' +
          (canEdit ? massPanelHtml() : '') +
          '<div class="koi-btree-count text-secondary" data-btree-count></div>' +
          '<div class="koi-btree-list" data-btree-list></div>' +
        '</div>' +
      '</div>'
    document.body.appendChild(overlay)
    state.overlay = overlay
    state.body = overlay.querySelector('[data-btree-body]')
    state.list = overlay.querySelector('[data-btree-list]')
    state.countEl = overlay.querySelector('[data-btree-count]')
    state.searchInput = overlay.querySelector('[data-btree-search-input]')
    state.panel = overlay.querySelector('[data-btree-mass-panel]')
    state.massToggle = overlay.querySelector('[data-btree-mass-toggle]')
    state.textarea = overlay.querySelector('[data-btree-mass-input]')
    state.massSubmit = overlay.querySelector('[data-btree-mass-submit]')
    state.massProgress = overlay.querySelector('[data-btree-mass-progress]')
    state.massResults = overlay.querySelector('[data-btree-mass-results]')
    state.refreshButton = overlay.querySelector('[data-btree-refresh]')

    overlay.addEventListener('click', function (event) {
      if (current !== state) return
      if (event.target === overlay) close()
    })
    overlay.querySelector('[data-btree-close]').addEventListener('click', close)
    state.refreshButton.addEventListener('click', async function () {
      if (current !== state || state.massBusy || state.savingKey) return
      state.refreshButton.disabled = true
      try { await state.options.reload() } catch (error) {}
      if (current !== state) return
      state.refreshButton.disabled = false
      renderList()
      loadMissingFish()
    })
    state.searchInput.addEventListener('input', applyFilter)
    state.searchInput.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !state.searchInput.value) return
      event.preventDefault()
      state.searchInput.value = ''
      applyFilter()
    })
    if (state.massToggle && state.panel) {
      state.massToggle.addEventListener('click', function () {
        var openNow = state.panel.hidden
        state.panel.hidden = !openNow
        state.massToggle.setAttribute('aria-expanded', openNow ? 'true' : 'false')
        if (openNow && state.textarea) state.textarea.focus()
      })
    }
    if (state.massSubmit) state.massSubmit.addEventListener('click', saveMassEntry)
    if (state.textarea) {
      state.textarea.addEventListener('keydown', function (event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault()
          saveMassEntry()
        }
      })
    }
    state.list.addEventListener('click', function (event) {
      if (current !== state) return
      var zoomButton = event.target.closest('[data-btree-zoom-session]')
      if (zoomButton) {
        openZoom(
          zoomButton.getAttribute('data-btree-zoom-session'),
          zoomButton.getAttribute('data-btree-zoom-role'),
          Number(zoomButton.getAttribute('data-btree-zoom-index'))
        )
        return
      }
      var copyButton = event.target.closest('[data-btree-copy]')
      if (copyButton) {
        copySessionName(copyButton.getAttribute('data-btree-copy'), copyButton)
        return
      }
      var saveButton = event.target.closest('[data-btree-save]')
      if (saveButton && !saveButton.disabled) {
        saveRename(saveButton.getAttribute('data-btree-save'), saveButton)
        return
      }
      var head = event.target.closest('[data-btree-session-toggle]')
      if (head) {
        if (event.target.closest('input, button, textarea, select, a, label')) return
        toggleSession(head.closest('[data-btree-session]'))
      }
    })
    state.list.addEventListener('input', function (event) {
      if (current !== state) return
      var input = event.target.closest ? event.target.closest('[data-btree-input]') : null
      if (!input) return
      state.drafts[input.getAttribute('data-btree-input')] = input.value
      updateSaveState(input)
      var row = input.closest('[data-btree-rename]')
      var errorEl = row ? row.querySelector('[data-btree-error]') : null
      if (errorEl) errorEl.textContent = ''
    })
    state.list.addEventListener('keydown', function (event) {
      if (current !== state) return
      var head = event.target.closest ? event.target.closest('[data-btree-session-toggle]') : null
      if (head && event.target === head && (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar')) {
        event.preventDefault()
        toggleSession(head.closest('[data-btree-session]'))
        return
      }
      var input = event.target.closest ? event.target.closest('[data-btree-input]') : null
      if (!input) return
      if (event.key === 'Enter') {
        event.preventDefault()
        var row = input.closest('[data-btree-rename]')
        var button = row ? row.querySelector('[data-btree-save]') : null
        if (button && !button.disabled) saveRename(button.getAttribute('data-btree-save'), button)
      } else if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        var key = input.getAttribute('data-btree-input')
        var original = Object.prototype.hasOwnProperty.call(state.originalValues, key) ? state.originalValues[key] : ''
        input.value = original
        delete state.drafts[key]
        updateSaveState(input)
        var row2 = input.closest('[data-btree-rename]')
        var errorEl = row2 ? row2.querySelector('[data-btree-error]') : null
        if (errorEl) errorEl.textContent = ''
      }
    })
    state.onKey = function (event) {
      if (event.key !== 'Escape') return
      if (document.querySelector('[data-koi-zoom-overlay]')) return
      if (document.querySelector('.koi-picker-overlay')) return
      if (event.target && event.target.closest) {
        if (event.target.closest('[data-btree-input]')) return
        if (event.target.closest('[data-btree-mass-panel]')) return
        if (event.target.closest('.koi-btree-search')) return
      }
      close()
    }
    document.addEventListener('keydown', state.onKey, true)
    state.bodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    renderList()
    loadMissingFish()
  }

  window.KoiBreedingTree = {
    open: open,
    close: close,
    parseMassText: parseMassText
  }
})()
