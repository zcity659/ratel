(function (root, factory) {
    'use strict';
    var api = factory();
    if (typeof module === 'object' && module.exports) {
        // Pure helpers and an injectable DOM installer for offline Node tests.
        module.exports = api;
    } else if (root) {
        root.RDAAttribution = api;
    }
}(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    var ATTR_KEYS = ['roistat_visit'].concat(UTM_KEYS, ['yclid', 'ym_uid']);
    var PREFIX = 'rda_attr_';
    var SENTINEL = PREFIX + 'utm_recorded';

    function clean(value, key) {
        if (typeof value !== 'string' && typeof value !== 'number') return '';
        value = String(value).replace(/<[^>]*>/g, '').replace(/[\x00-\x1f\x7f]/g, '').trim();
        if (/^(?:undefined|null|nocookie|nan|false)$/i.test(value)) return '';
        if (key === 'roistat_visit') {
            if (!/^[0-9]+$/.test(value)) return '';
            value = value.replace(/^0+/, '');
        }
        if ((key === 'yclid' || key === 'ym_uid') && /^0+$/.test(value)) return '';
        return Array.from(value).slice(0, 500).join('');
    }

    function parseCookies(header) {
        var result = Object.create(null);
        String(header || '').split(';').forEach(function (part) {
            var equal = part.indexOf('=');
            if (equal < 1) return;
            try {
                var name = decodeURIComponent(part.slice(0, equal).trim());
                var value = decodeURIComponent(part.slice(equal + 1));
                if (!Object.prototype.hasOwnProperty.call(result, name)) result[name] = value;
            } catch (ignored) { /* One malformed cookie must not disable form attribution. */ }
        });
        return result;
    }

    function cookie(name, value, options) {
        var days = Number(options.cookie_ttl_days);
        days = Number.isFinite(days) && days >= 1 && days <= 3650 ? days : 90;
        var seconds = Math.floor(days * 86400);
        var now = typeof options.now === 'number' ? options.now : Date.now();
        return encodeURIComponent(name) + '=' + encodeURIComponent(value) +
            '; Max-Age=' + seconds + '; Expires=' + new Date(now + seconds * 1000).toUTCString() +
            '; Path=/; SameSite=Lax' + (options.secure ? '; Secure' : '');
    }

    /** Returns values and cookie writes; never reads or mutates browser globals. */
    function capture(search, cookieHeader, options) {
        options = options || {};
        var jar = parseCookies(cookieHeader);
        var query = new URLSearchParams(search || '');
        var values = Object.create(null);
        var writes = [];
        var group = Object.create(null);
        var recorded = jar[SENTINEL] === '1';
        UTM_KEYS.forEach(function (key) {
            var stored = clean(jar[PREFIX + key], key);
            if (stored) group[key] = stored;
        });
        // Also adopt existing namespaced values as one group during upgrades.
        recorded = recorded || Object.keys(group).length > 0;
        if (!recorded) {
            UTM_KEYS.forEach(function (key) {
                var value = clean(query.get(key), key);
                if (value) group[key] = value;
            });
            // Legacy cookies are adopted together only when this URL has no campaign.
            if (!Object.keys(group).length) {
                UTM_KEYS.forEach(function (key) {
                    var value = clean(jar[key], key);
                    if (value) group[key] = value;
                });
            }
            recorded = Object.keys(group).length > 0;
        }
        if (recorded) {
            UTM_KEYS.forEach(function (key) {
                if (group[key]) values[key] = group[key];
            });
            if (jar[SENTINEL] !== '1') {
                UTM_KEYS.forEach(function (key) {
                    if (group[key]) writes.push(cookie(PREFIX + key, group[key], options));
                });
                writes.push(cookie(SENTINEL, '1', options));
            }
        }
        var yclid = clean(jar[PREFIX + 'yclid'], 'yclid') || clean(query.get('yclid'), 'yclid') || clean(jar.yclid, 'yclid');
        if (yclid) {
            values.yclid = yclid;
            if (!clean(jar[PREFIX + 'yclid'], 'yclid')) writes.push(cookie(PREFIX + 'yclid', yclid, options));
        }
        var ym = clean(jar._ym_uid, 'ym_uid') || clean(jar.ym_uid, 'ym_uid') || clean(jar.metrikaClientId, 'ym_uid');
        if (ym) values.ym_uid = ym;
        var visit = clean(jar.roistat_visit, 'roistat_visit');
        if (visit) values.roistat_visit = visit;
        return {values: values, writes: writes, recorded: recorded};
    }

    function uuid(crypto) {
        if (!crypto) return '';
        if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        if (typeof crypto.getRandomValues !== 'function') return '';
        var bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        var hex = Array.from(bytes, function (byte) { return byte.toString(16).padStart(2, '0'); }).join('');
        return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    }

    function resolveFormId(form) {
        var wrapper = form.closest ? form.closest('.wpcf7') : null;
        var input = form.querySelector('input[name="_wpcf7"]');
        return input && input.value ? String(input.value) : String(wrapper && wrapper.getAttribute('data-wpcf7-id') || '');
    }

    function install(win, config) {
        var doc = win.document;
        var selector = config.form_selector || '.wpcf7 form';
        var allowed = (config.allowed_form_ids || []).map(String);
        var forms = new WeakMap();
        var memory = null;
        function current() {
            var result = capture(win.location.search, doc.cookie, {
                cookie_ttl_days: config.cookie_ttl_days,
                secure: win.location.protocol === 'https:'
            });
            result.writes.forEach(function (write) { doc.cookie = write; });
            // A consent policy or browser may reject writes. Keep the first touch for this page.
            if (memory && memory.recorded) {
                UTM_KEYS.forEach(function (key) {
                    delete result.values[key];
                    if (memory.values[key]) result.values[key] = memory.values[key];
                });
                result.recorded = true;
            }
            if (memory && memory.values.yclid) result.values.yclid = memory.values.yclid;
            memory = result;
            return result;
        }
        function hidden(form, name, value) {
            var input = form.querySelector('input[name="' + name + '"]');
            if (!input) {
                input = doc.createElement('input');
                input.type = 'hidden';
                input.name = name;
                form.appendChild(input);
            }
            input.value = value;
            input.defaultValue = value;
        }
        function hydrate(form, formData) {
            var result = current();
            var state = forms.get(form);
            if (!state) return;
            ATTR_KEYS.forEach(function (key) {
                var value = result.values[key] || '';
                hidden(form, PREFIX + key, value);
                if (formData) formData.set(PREFIX + key, value);
            });
            hidden(form, SENTINEL, result.recorded ? '1' : '');
            hidden(form, 'rda_submission_id', state.id);
            if (formData) {
                formData.set(SENTINEL, result.recorded ? '1' : '');
                formData.set('rda_submission_id', state.id);
            }
        }
        function attach(form) {
            var formId = resolveFormId(form);
            if (allowed.indexOf(String(formId || '')) === -1) return;
            if (!forms.has(form)) {
                forms.set(form, {id: uuid(win.crypto)});
                form.addEventListener('formdata', function (event) { hydrate(form, event.formData); });
                form.addEventListener('reset', function () { win.setTimeout(function () { hydrate(form); }, 0); });
            }
            hydrate(form);
        }
        function scan(node) {
            if (node.nodeType !== 1 && node.nodeType !== 9) return;
            if (node.matches && node.matches(selector)) attach(node);
            node.querySelectorAll(selector).forEach(attach);
        }
        function start() {
            current();
            scan(doc);
            doc.addEventListener('wpcf7mailsent', function (event) {
                // CF7 dispatches on its .wpcf7 wrapper, not necessarily the form itself.
                var target = event.target;
                var form = target && target.matches && target.matches(selector) ? target :
                    (target && target.querySelector ? target.querySelector('form') : null);
                if (form && forms.has(form)) {
                    forms.get(form).id = uuid(win.crypto);
                    hydrate(form);
                }
            });
            if (win.MutationObserver) {
                var observer = new win.MutationObserver(function (mutations) {
                    mutations.forEach(function (mutation) { mutation.addedNodes.forEach(scan); });
                });
                observer.observe(doc.documentElement, {childList: true, subtree: true});
            }
        }
        if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start, {once: true});
        else start();
    }
    return {UTM_KEYS: UTM_KEYS, ATTR_KEYS: ATTR_KEYS, clean: clean, parseCookies: parseCookies, capture: capture, cookie: cookie, uuid: uuid, resolveFormId: resolveFormId, install: install};
}));
