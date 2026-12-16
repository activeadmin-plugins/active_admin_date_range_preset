// Plain script with no imports or exports, so the same file runs as a classic
// script (Sprockets on Active Admin 3) and as an ES module (importmap on
// Active Admin 4). Either way the API is window.ActiveAdminDateRangePreset.
(function () {
  if (window.ActiveAdminDateRangePreset) { return; }

  var defaults = {
    // Manual global time shift, from UTC can be +/- number
    hours_offset: 0,

    // date_to_human_readable = true, then "date_to" consider as including full day without last second
    //  For example Today will be:
    //   true
    //     2015-06-10 - 2015-06-10
    //     2015-06-10 00:00:00 - 2015-06-10 23:59:59
    //   false
    //     2015-06-10 - 2015-06-11
    //     2015-06-10 00:00:00 - 2015-06-11 00:00:00
    date_to_human_readable: false,

    // Display time or not on text inputs: 2015-06-10 vs 2015-06-10 00:00:00
    show_time: false,

    // Array of additional ranges: { title: 'Last 30 days', start: Date, end: Date }
    add_range: []
  };

  var PRESETS = [
    { key: 'today', title: 'Today', range: function (now) {
      var start = day(now, 0);
      return [start, day(start, 1)];
    } },
    { key: 'yesterday', title: 'Yesterday', range: function (now) {
      return [day(now, -1), day(now, 0)];
    } },
    { key: 'week', title: 'This Week', range: function (now) {
      var start = day(now, -daysSinceMonday(now));
      return [start, day(start, 7)];
    } },
    { key: 'month', title: 'This Month', range: function (now) {
      return [
        new Date(now.getFullYear(), now.getMonth(), 1),
        new Date(now.getFullYear(), now.getMonth() + 1, 1)
      ];
    } },
    { key: 'last_week', title: 'Last Week', range: function (now) {
      var end = day(now, -daysSinceMonday(now));
      return [day(end, -7), end];
    } },
    { key: 'last_month', title: 'Last Month', range: function (now) {
      return [
        new Date(now.getFullYear(), now.getMonth() - 1, 1),
        new Date(now.getFullYear(), now.getMonth(), 1)
      ];
    } }
  ];

  function day(date, shift) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + shift);
  }

  // getDay() counts from Sunday, so a plain `- getDay() + 1` lands on
  // tomorrow for Sundays and hands back the week that has not started yet.
  function daysSinceMonday(date) {
    return (date.getDay() + 6) % 7;
  }

  function pad(num) {
    return (num < 10 ? '0' : '') + num;
  }

  // active_admin_theme turns date and datetime-local inputs into text fields
  // and keeps the original type in data-aat-date.
  function fieldKind(input) {
    return input.getAttribute('data-aat-date') || input.type;
  }

  // Native date inputs only accept ISO values, so the field kind picks the
  // format; text inputs keep the format the plugin has always written. The
  // theme's text fields show a datetime with a space, not the "T".
  function formatFor(input, date, opts) {
    var ymd = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    var hm = pad(date.getHours()) + ':' + pad(date.getMinutes());
    var hms = hm + ':' + pad(date.getSeconds());
    var kind = fieldKind(input);
    var separator = input.type === 'text' ? ' ' : 'T';
    if (kind === 'date') { return ymd; }
    if (kind === 'datetime-local') { return ymd + separator + (allowsSeconds(input) ? hms : hm); }
    return opts.show_time ? ymd + ' ' + hms : ymd;
  }

  // The default step of a datetime-local input is 60 seconds, and a value with
  // seconds then fails validation and blocks the form submit.
  function allowsSeconds(input) {
    var step = input.getAttribute('step');
    return step === 'any' || (step !== null && Number(step) % 60 !== 0);
  }

  // active_admin_datetimepicker's lteq_datetime_picker predicate is a strict
  // `<`: its range ends at the first instant after the last day. An input
  // cannot hold 23:59:59.999, so date_to_human_readable must not step back.
  function exclusiveEnd(input) {
    return !!input && /_lteq_datetime_picker\]?$/.test(input.name || '');
  }

  // "Now" in UTC shifted by hours_offset, as a local Date whose fields hold
  // those wall-clock values.
  function shiftedNow(opts) {
    var now = new Date();
    var utc = new Date(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(),
      now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds(),
      now.getUTCMilliseconds()
    );
    return new Date(utc.getTime() + opts.hours_offset * 60 * 60 * 1000);
  }

  function setValue(input, value) {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Also takes a jQuery object, which hosts migrating from the jQuery plugin
  // still pass.
  function resolveInput(option) {
    if (!option) { return null; }
    if (typeof option === 'string') { return document.querySelector(option); }
    return option.jquery ? option[0] || null : option;
  }

  // .aat-date-input-native is active_admin_theme's nameless picker helper.
  function fieldInputs(el) {
    return el.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not(.aat-date-input-native)');
  }

  // A wrapper holding both inputs (a date_range filter) uses its first and
  // last. A Formtastic .datetime_preset_pair is two wrappers with one input
  // each, so the "to" input lives in the next wrapper. Only that class looks
  // there: any other element must not write into an unrelated next field.
  function detectInputs(el, options) {
    var inputs = fieldInputs(el);
    var gteq = inputs[0];
    var lteq = inputs[inputs.length - 1];
    var next = el.nextElementSibling;
    // A lone pair input with no partner gets only the start, not both ends.
    if (inputs.length < 2 && el.classList.contains('datetime_preset_pair')) {
      lteq = (next && fieldInputs(next)[0]) || null;
    }
    return [resolveInput(options.gteq_input) || gteq, resolveInput(options.lteq_input) || lteq];
  }

  var closeOpenMenu = function () {};

  function menuItems(opts) {
    var items = PRESETS.map(function (preset) {
      return { key: preset.key, className: 'btn_' + preset.key, title: preset.title, range: preset.range };
    });
    opts.add_range.forEach(function (range, i) {
      items.push({ key: 'custom_' + i, className: 'btn_date_range_' + i, title: range.title, range: function () {
        return [day(range.start, 0), day(range.end, 0)];
      } });
    });
    return items;
  }

  function openMenu(toggle, opts, fill) {
    closeOpenMenu();

    var items = menuItems(opts);
    var menu = document.createElement('div');
    menu.className = 'block_timerange';
    menu.setAttribute('data-date-range-preset-menu', '');
    menu.setAttribute('role', 'menu');

    items.forEach(function (item) {
      var row = document.createElement('div');
      var button = document.createElement('span');
      button.className = item.className;
      button.setAttribute('data-date-range-preset', item.key);
      button.setAttribute('role', 'menuitem');
      button.tabIndex = 0;
      button.textContent = item.title;
      row.appendChild(button);
      menu.appendChild(row);
    });

    var box = toggle.getBoundingClientRect();
    menu.style.minWidth = box.width + 'px';
    menu.style.top = (box.top + window.scrollY) + 'px';
    menu.style.left = (box.left + window.scrollX) + 'px';

    function choose(target) {
      var button = target.closest('[data-date-range-preset]');
      if (!button) { return; }
      var key = button.getAttribute('data-date-range-preset');
      var item = items.filter(function (it) { return it.key === key; })[0];
      closeOpenMenu();
      fill(item.range(shiftedNow(opts)));
    }

    menu.addEventListener('click', function (e) { choose(e.target); });
    menu.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose(e.target);
        toggle.focus();
      } else if (e.key === 'Escape') {
        closeOpenMenu();
        toggle.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var buttons = Array.prototype.slice.call(menu.querySelectorAll('[data-date-range-preset]'));
        var step = e.key === 'ArrowDown' ? 1 : -1;
        var at = buttons.indexOf(document.activeElement);
        // With no preset focused, ArrowUp starts from the bottom.
        if (at === -1) { at = step === 1 ? -1 : 0; }
        buttons[(at + step + buttons.length) % buttons.length].focus();
      }
    });

    // Tabbing out of the menu closes it. A null relatedTarget is a click on
    // something unfocusable, which onOutsideClick already handles.
    menu.addEventListener('focusout', function (e) {
      if (e.relatedTarget && !menu.contains(e.relatedTarget)) { closeOpenMenu(); }
    });

    // No stopPropagation: this listener only watches for a click that should
    // close the menu. Active Admin delegates Clear Filters and the has_many
    // buttons from <document>, so swallowing the event would break them.
    function onOutsideClick(e) {
      if (!menu.contains(e.target)) { closeOpenMenu(); }
    }

    closeOpenMenu = function () {
      menu.remove();
      document.body.removeEventListener('click', onOutsideClick);
      toggle.setAttribute('aria-expanded', 'false');
      closeOpenMenu = function () {};
    };

    // Append and bind in the same tick, so the presets are live as soon as
    // the menu is in the document.
    document.body.appendChild(menu);
    document.body.addEventListener('click', onOutsideClick);

    // A link at the right edge of a sidebar would push the menu off screen.
    var overflow = menu.getBoundingClientRect().right - document.documentElement.clientWidth;
    if (overflow > 0) { menu.style.left = Math.max(0, box.left + window.scrollX - overflow) + 'px'; }
    toggle.setAttribute('aria-expanded', 'true');

    // The menu sits at the end of <body>, out of the tab order near the link.
    var first = menu.querySelector('[data-date-range-preset]');
    if (first) { first.focus(); }
  }

  // Read at click time: on Active Admin 4 the module, and so the auto-init,
  // runs before a host module that imports it can set defaults.
  function currentOptions(el, options) {
    // api.defaults, so a host that replaces the whole object is still heard.
    var opts = Object.assign({}, api.defaults, options);
    opts.add_range = opts.add_range || [];

    // The attribute is authoritative in both directions when present.
    var showTime = el.getAttribute('data-show-time');
    if (showTime !== null) { opts.show_time = showTime === 'true'; }
    return opts;
  }

  function initElement(el, options) {
    // Re-initialising replaces the wiring instead of adding to it, so a host
    // call with options after the auto-init wins. The listener lives on the
    // link, so dropping the old link drops the old wiring with it.
    el.querySelectorAll('[data-date-range-preset-toggle]').forEach(function (link) { link.remove(); });

    var inputs = detectInputs(el, options);
    var gteq = inputs[0];
    var lteq = inputs[1];

    var toggle = document.createElement('a');
    toggle.href = '#';
    toggle.className = 'btn_timerange';
    toggle.textContent = 'Set range';
    toggle.setAttribute('data-date-range-preset-toggle', '');
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('aria-expanded', 'false');

    var label = el.querySelector('label');
    if (label) {
      label.classList.add('datetime_preset_filter_label');
      label.appendChild(toggle);
    } else {
      el.insertBefore(toggle, el.firstChild);
    }

    toggle.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var opts = currentOptions(el, options);
      openMenu(toggle, opts, function (range) {
        var end = range[1];
        if (opts.date_to_human_readable && !exclusiveEnd(lteq)) { end = new Date(end.getTime() - 1000); }
        if (gteq) { setValue(gteq, formatFor(gteq, range[0], opts)); }
        if (lteq) { setValue(lteq, formatFor(lteq, end, opts)); }
      });
    });
  }

  function toElements(target) {
    if (typeof target === 'string') { return Array.prototype.slice.call(document.querySelectorAll(target)); }
    if (target instanceof Element) { return [target]; }
    return Array.prototype.slice.call(target || []);
  }

  // target: a CSS selector, an Element, or a list of Elements.
  function init(target, options) {
    var elements = toElements(target);
    elements.forEach(function (el) { initElement(el, options || {}); });
    return elements;
  }

  var api = { defaults: defaults, init: init };
  window.ActiveAdminDateRangePreset = api;

  function autoInit() {
    init('.datetime_preset_pair');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }
})();
