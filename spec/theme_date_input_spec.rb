require 'spec_helper'

# active_admin_theme turns date and datetime-local inputs into ISO text fields
# marked with data-aat-date, each followed by a nameless native helper input.
# spec/fixtures/active_admin_theme/date_input.js is that script as tagged in
# active_admin_theme v4.0.0.beta8, loaded as-is so the spec runs on every leg.
describe 'active_admin_theme ISO date inputs', type: :feature, js: true do

  THEME_NOON_UTC = '2026-09-30T12:00:00Z'.freeze
  THEME_DATE_INPUT = File.read(File.expand_path('fixtures/active_admin_theme/date_input.js', __dir__))

  before do
    add_post_resource
    freeze_browser_time(THEME_NOON_UTC)
    visit '/admin/posts'
  end

  def inject_filter(id, type, attr, suffix: '', show_time: nil)
    data = show_time.nil? ? '' : " data-show-time=\"#{show_time}\""
    page.execute_script(<<~JS)
      document.querySelector('form').insertAdjacentHTML('afterbegin',
        '<div id="#{id}" class="filter_date_time_range"#{data}>' +
        '<label>#{attr}</label><div class="filters-form-input-group">' +
        '<input type="#{type}" name="q[#{attr}_gteq#{suffix}]" data-range="from">' +
        '<input type="#{type}" name="q[#{attr}_lteq#{suffix}]" data-range="to">' +
        '</div></div>');
    JS
  end

  # A Formtastic .datetime_preset_pair: one input per wrapper, the "to" input
  # in the next wrapper. #{id}_box holds both, so range() finds them.
  def inject_pair(id, type, step: nil)
    attrs = %(type="#{type}"#{step ? %( step="#{step}") : ''})
    page.execute_script(<<~JS)
      document.querySelector('form').insertAdjacentHTML('afterbegin',
        '<div id="#{id}_box">' +
        '<div id="#{id}" class="datetime_preset_pair"><label>From</label><input #{attrs} name="p[from]" data-range="from"></div>' +
        '<div><label>To</label><input #{attrs} name="p[to]" data-range="to"></div>' +
        '</div>');
    JS
  end

  def load_theme
    page.execute_script(<<~JS, THEME_DATE_INPUT)
      var script = document.createElement('script');
      script.type = 'module';
      script.textContent = arguments[0];
      document.head.appendChild(script);
    JS
    expect(page).to have_css('input[data-aat-date]', minimum: 2)
  end

  def init(id, options = {})
    page.execute_script("ActiveAdminDateRangePreset.init('##{id}', #{options.to_json});")
  end

  def pick(id, preset = 'today')
    page.find("##{id} [data-date-range-preset-toggle]").click
    page.find("[data-date-range-preset-menu] [data-date-range-preset='#{preset}']").click
  end

  def range(id)
    %w[from to].map { |bound| page.find("##{id} [data-range='#{bound}']").value }
  end

  def helper_values(id)
    page.all("##{id} input.aat-date-input-native", visible: :all).map(&:value)
  end

  def valid?(id)
    page.evaluate_script("Array.from(document.querySelectorAll('##{id} [data-range]')).every(function (i) { return i.checkValidity(); })")
  end

  context 'when the plugin initialises after the theme upgrade' do
    it 'fills a date filter with YYYY-MM-DD, even with show_time' do
      inject_filter('aat_date', 'date', 'published_on', show_time: true)
      load_theme
      init('aat_date')
      pick('aat_date', 'week')

      expect(range('aat_date')).to eq(%w[2026-09-28 2026-10-05])
    end

    it 'fills a datetime filter with YYYY-MM-DD HH:MM on both ends' do
      inject_filter('aat_datetime', 'datetime-local', 'published_at', show_time: true)
      load_theme
      init('aat_datetime')
      pick('aat_datetime')

      expect(range('aat_datetime')).to eq(['2026-09-30 00:00', '2026-10-01 00:00'])
      expect(valid?('aat_datetime')).to be(true)
    end

    it 'fills a form pair with the "to" input in the next wrapper' do
      inject_pair('aat_pair', 'date')
      load_theme
      init('aat_pair')
      pick('aat_pair')

      expect(range('aat_pair_box')).to eq(%w[2026-09-30 2026-10-01])
    end

    it 'writes seconds into a form pair whose step allows them' do
      inject_pair('aat_pair_s', 'datetime-local', step: 1)
      load_theme
      init('aat_pair_s', date_to_human_readable: true)
      pick('aat_pair_s')

      expect(range('aat_pair_s_box')).to eq(['2026-09-30 00:00:00', '2026-09-30 23:59:59'])
      expect(valid?('aat_pair_s_box')).to be(true)
    end

    it 'ends a human-readable datetime range at the last whole minute' do
      inject_filter('aat_datetime_hr', 'datetime-local', 'published_at')
      load_theme
      init('aat_datetime_hr', date_to_human_readable: true)
      pick('aat_datetime_hr')

      expect(range('aat_datetime_hr')).to eq(['2026-09-30 00:00', '2026-09-30 23:59'])
      expect(valid?('aat_datetime_hr')).to be(true)
    end

    # active_admin_datetimepicker's _lteq_datetime_picker is a strict `<`.
    it 'keeps the exclusive end of a datetime_picker range' do
      inject_filter('aat_dtp', 'datetime-local', 'published_at', suffix: '_datetime_picker')
      load_theme
      init('aat_dtp', date_to_human_readable: true)
      pick('aat_dtp')

      expect(range('aat_dtp')).to eq(['2026-09-30 00:00', '2026-10-01 00:00'])
    end
  end

  context 'when the plugin initialises before the theme upgrade' do
    it 'reads the field kind at pick time' do
      inject_filter('aat_early', 'datetime-local', 'published_at', show_time: true)
      init('aat_early')
      load_theme
      pick('aat_early')

      expect(range('aat_early')).to eq(['2026-09-30 00:00', '2026-10-01 00:00'])
    end

    it 'fills a form pair' do
      inject_pair('aat_pair_early', 'datetime-local')
      init('aat_pair_early')
      load_theme
      pick('aat_pair_early')

      expect(range('aat_pair_early_box')).to eq(['2026-09-30 00:00', '2026-10-01 00:00'])
    end
  end

  # The plugin dispatches input and change on every field it writes; the
  # theme sets the helper value without events.
  it 'leaves the helper inputs to the theme' do
    inject_filter('aat_sync', 'datetime-local', 'published_at')
    load_theme
    init('aat_sync')
    page.execute_script(<<~JS)
      window.helperEvents = 0;
      document.querySelectorAll('#aat_sync .aat-date-input-native').forEach(function (helper) {
        helper.addEventListener('input', function () { window.helperEvents++; });
      });
    JS
    pick('aat_sync')

    expect(page.evaluate_script('window.helperEvents')).to eq(0)
    expect(helper_values('aat_sync')).to eq(['2026-09-30T00:00', '2026-10-01T00:00'])
  end
end
