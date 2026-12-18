require 'spec_helper'

describe 'where the "Set range" link sits', type: :feature, js: true do

  before { add_post_resource }

  # [left, top, width] of the label and of the link inside it.
  def geometry_of(scope)
    page.evaluate_script(<<~JS)
      (function () {
        var wrap  = document.querySelector('#{scope}');
        var label = wrap.querySelector('label');
        var link  = wrap.querySelector('a.btn_timerange');
        var box   = function (e) {
          var b = e.getBoundingClientRect();
          return { left: Math.round(b.left), top: Math.round(b.top),
                   width: Math.round(b.width), bottom: Math.round(b.bottom) };
        };
        return { label: box(label), link: box(link) };
      })();
    JS
  end

  # Active Admin gives a form label a 240px column. Floating the link to the
  # right of that column parks it far from the inputs it drives, with nothing
  # between the two. The documented look -- and the one the README screenshots
  # show -- is the link on its own line directly under the label text.
  context 'in a form pair' do
    before { visit '/admin/posts/new' }

    let(:geometry) { geometry_of('.datetime_preset_pair') }

    it 'starts at the same left edge as the label' do
      expect(geometry['link']['left']).to be_within(2).of(geometry['label']['left'])
    end

    it 'sits on its own line below the label text' do
      expect(geometry['link']['top']).to be >= geometry['label']['top']
    end

    it 'is only as wide as its own text, so the underline does not span the column' do
      expect(geometry['link']['width']).to be < geometry['label']['width']
    end
  end

  # A label whose text fits a line but leaves no room for the floated link must
  # still contain it. The text is grown here into that window, so the example
  # does not depend on the font.
  context 'in the sidebar filter when the label text leaves no room for the link' do
    before { visit '/admin/posts' }

    let(:result) do
      page.evaluate_script(<<~JS)
        (function () {
          var wrap  = document.querySelector('#{PageHelpers::FILTER}');
          var label = wrap.querySelector('label');
          var link  = wrap.querySelector('a.btn_timerange');
          var field = wrap.querySelector('input:not([type="hidden"])');
          var text  = Array.prototype.find.call(label.childNodes, function (n) { return n.nodeType === 3; });
          var range = document.createRange();
          var width = function (e) { return e.getBoundingClientRect().width; };
          var before = width(field);
          var room = width(link) + parseFloat(getComputedStyle(link).marginRight);
          var fits = false;
          for (var n = 1; n < 200 && !fits; n++) {
            text.nodeValue = new Array(n + 1).join('a');
            range.selectNode(text);
            var used = width(range);
            fits = used <= width(label) && used + room > width(label);
          }
          return { fits: fits, before: before, after: width(field),
                   labelBottom: label.getBoundingClientRect().bottom,
                   linkBottom: link.getBoundingClientRect().bottom };
        })();
      JS
    end

    it 'finds a label length in the window' do
      expect(result['fits']).to be(true)
    end

    it 'keeps the link inside the label box' do
      expect(result['linkBottom']).to be <= result['labelBottom'] + 1
    end

    it 'keeps the fields as wide as they were' do
      expect(result['after']).to be_within(1).of(result['before'])
    end
  end

  # The sidebar is the other half of the same CSS rule. There the label and the
  # link share a narrow panel, right alignment is what the README shows, and
  # nothing here should change it.
  context 'in the sidebar filter' do
    before { visit '/admin/posts' }

    let(:geometry) { geometry_of(PageHelpers::FILTER) }

    it 'stays pinned to the right of the label' do
      label_right = geometry['label']['left'] + geometry['label']['width']
      link_right = geometry['link']['left'] + geometry['link']['width']

      expect(link_right).to be_within(10).of(label_right)
    end
  end
end
