import { describe, expect, it } from 'vitest';
import { toDescription, toPlainText } from './excerpt';
import { safeUrl, sanitizeHtml } from './sanitize-html';

describe('sanitizeHtml', () => {
	it('passes through the markup the editor actually emits', () => {
		const html =
			'<h2 class="text-3xl font-bold" style="text-align: center">Schedule</h2>' +
			'<p class="text-md w-full">Practice is <strong class="font-bold">daily</strong>.</p>' +
			'<ul class="list-disc pl-6"><li><p>Bring a singlet</p></li></ul>' +
			'<mark data-color="amber" class="px-1 rounded-sm bg-amber-200">note</mark>' +
			'<a class="text-blue-500" href="/teams/varsity" target="_blank" rel="noopener noreferrer nofollow">Varsity</a>';

		expect(sanitizeHtml(html)).toBe(html);
	});

	it('is empty for empty input', () => {
		expect(sanitizeHtml(null)).toBe('');
		expect(sanitizeHtml(undefined)).toBe('');
		expect(sanitizeHtml('')).toBe('');
	});

	it('drops script subtrees but keeps their siblings', () => {
		expect(sanitizeHtml('<p>a</p><script>alert(1)</script><p>b</p>')).toBe(
			'<p>a</p><p>b</p>',
		);
	});

	it.each([
		['iframe', '<iframe src="https://evil.test"></iframe>'],
		['style', '<style>p{display:none}</style>'],
		['svg', '<svg><animate onbegin="alert(1)"></animate></svg>'],
		['form', '<form action="https://evil.test"><input name="a"></form>'],
	])('drops the whole %s subtree', (_name, html) => {
		expect(sanitizeHtml(`<p>keep</p>${html}`)).toBe('<p>keep</p>');
	});

	it('unwraps unknown elements rather than losing their text', () => {
		expect(
			sanitizeHtml('<div><section>hello <em>there</em></section></div>'),
		).toBe('hello <em>there</em>');
	});

	it('drops event handler attributes', () => {
		expect(sanitizeHtml('<p onclick="alert(1)" class="a">hi</p>')).toBe(
			'<p class="a">hi</p>',
		);
		expect(sanitizeHtml('<img src="/media/a.png" onerror="alert(1)">')).toBe(
			'<img src="/media/a.png" style="max-width: 100%; height: auto">',
		);
	});

	it('drops attributes that are not allowlisted for the tag', () => {
		expect(sanitizeHtml('<p id="x" data-foo="y">hi</p>')).toBe('<p>hi</p>');
		// `title` is allowed on <a>, not on <p>.
		expect(
			sanitizeHtml('<p title="x">hi</p><a href="/a" title="y">z</a>'),
		).toBe('<p>hi</p><a href="/a" title="y">z</a>');
	});

	it('closes the quote-breakout that ultrahtml’s own renderer leaves open', () => {
		// Single-quoted source, so the value really does contain a `"`. Rendered
		// without escaping this becomes a live onmouseover handler.
		const out = sanitizeHtml(
			`<a href='/a' title='x" onmouseover="alert(1)'>z</a>`,
		);
		expect(out).toBe(
			'<a href="/a" title="x&quot; onmouseover=&quot;alert(1)">z</a>',
		);
		expect(out).not.toMatch(/onmouseover="/);
	});

	it.each([
		'javascript:alert(1)',
		'JaVaScRiPt:alert(1)',
		' javascript:alert(1)',
		'java\tscript:alert(1)',
		'&#106;avascript:alert(1)',
		'&#x6a;avascript:alert(1)',
		'data:text/html;base64,PHNjcmlwdD4=',
		'vbscript:msgbox(1)',
	])('drops href %s', (href) => {
		const out = sanitizeHtml(`<a href="${href}">x</a>`);
		expect(out).toBe('<a>x</a>');
	});

	it.each([
		'https://morganwrestling.org/x',
		'http://example.test',
		'/teams/varsity',
		'#roster',
		'mailto:coach@example.test',
		'tel:+15555550123',
	])('keeps href %s', (href) => {
		expect(sanitizeHtml(`<a href="${href}">x</a>`)).toContain(`href="${href}"`);
	});

	it('keeps query strings intact through decode and re-escape', () => {
		expect(sanitizeHtml('<a href="https://a.test/?x=1&amp;y=2">x</a>')).toBe(
			'<a href="https://a.test/?x=1&amp;y=2">x</a>',
		);
	});

	it('narrows style to the alignment the editor emits', () => {
		expect(sanitizeHtml('<p style="text-align: right">x</p>')).toBe(
			'<p style="text-align: right">x</p>',
		);
		expect(
			sanitizeHtml(
				'<p style="position: fixed; inset: 0; text-align: left">x</p>',
			),
		).toBe('<p style="text-align: left">x</p>');
		expect(sanitizeHtml('<p style="position: fixed">x</p>')).toBe('<p>x</p>');
		expect(
			sanitizeHtml('<p style="background: url(javascript:alert(1))">x</p>'),
		).toBe('<p>x</p>');
	});

	it('adds rel to a target=_blank link that is missing one', () => {
		expect(sanitizeHtml('<a href="https://a.test" target="_blank">x</a>')).toBe(
			'<a href="https://a.test" target="_blank" rel="noopener noreferrer">x</a>',
		);
	});

	it('normalizes uppercase tags and attributes instead of dropping them', () => {
		expect(sanitizeHtml('<P CLASS="x">hi</P>')).toBe('<p class="x">hi</p>');
	});

	it('closes tags the author left open', () => {
		expect(sanitizeHtml('<p>a <strong>b')).toBe('<p>a <strong>b</strong></p>');
	});

	it('leaves encoded text encoded', () => {
		expect(sanitizeHtml('<p>a &amp; b &lt;c&gt;</p>')).toBe(
			'<p>a &amp; b &lt;c&gt;</p>',
		);
	});

	it('does not emit a closing tag for void elements', () => {
		expect(sanitizeHtml('<p>a<br>b</p><hr>')).toBe('<p>a<br>b</p><hr>');
	});
});

describe('safeUrl', () => {
	it('returns null for an unsafe scheme', () => {
		expect(safeUrl('javascript:alert(1)')).toBeNull();
	});

	it('returns the decoded url for a safe one', () => {
		expect(safeUrl('https://a.test/?x=1&amp;y=2')).toBe(
			'https://a.test/?x=1&y=2',
		);
	});

	it('treats a scheme-less value as relative', () => {
		expect(safeUrl('/teams/varsity')).toBe('/teams/varsity');
	});
});

const YT_ID = 'dQw4w9WgXcQ';
const YT_OUT = `<div class="youtube-embed"><iframe src="https://www.youtube-nocookie.com/embed/${YT_ID}" title="YouTube video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;

describe('sanitizeHtml images', () => {
	it('keeps a valid image, normalises style and guarantees max-width', () => {
		const out = sanitizeHtml(
			'<img src="/media/' +
				'a'.repeat(64) +
				'.png" alt="x" width="600" height="400" loading="lazy" data-media-key="k.png" style="WIDTH: 50%; Float: left; margin: 0px 1rem 1rem 0px; max-width: 2000px">',
		);
		expect(out).toContain('src="/media/' + 'a'.repeat(64) + '.png"');
		expect(out).toContain('width="600"');
		expect(out).toContain('loading="lazy"');
		expect(out).toContain('data-media-key="k.png"');
		expect(out).toContain(
			'style="width: 50%; float: left; margin: 0px 1rem 1rem 0px; max-width: 100%; height: auto"',
		);
	});

	it('adds the guard style when none was authored', () => {
		expect(sanitizeHtml('<img src="https://x.test/a.png">')).toBe(
			'<img src="https://x.test/a.png" style="max-width: 100%; height: auto">',
		);
	});

	it('only allows loading=lazy and numeric width/height', () => {
		const out = sanitizeHtml(
			'<img src="/media/a.png" loading="eager" width="100%" height="x">',
		);
		expect(out).not.toContain('loading');
		expect(out).not.toContain('width="');
		expect(out).not.toContain('height="x"');
	});

	it.each([
		'javascript:alert(1)',
		'JaVa&#09;Script:alert(1)',
		'&#106;avascript:alert(1)',
		'data:image/svg+xml,<svg onload=alert(1)>',
		'data:text/html,hi',
		'//evil.test/a.png',
		'/\\evil.test/a.png',
		'/a.svg#x" onerror="alert(1)',
		'ftp://x.test/a.png',
		'/other/a.png',
	])('drops img src %s', (src) => {
		const out = sanitizeHtml(
			`<img src="${src.replace(/"/g, '&quot;')}" alt="a">`,
		);
		expect(out).not.toContain('src=');
		expect(out).not.toContain('javascript');
		expect(out).not.toMatch(/onerror=/);
	});

	it('drops svg elements entirely', () => {
		expect(sanitizeHtml('<p>a</p><svg><image href="x"/></svg>')).toBe(
			'<p>a</p>',
		);
	});

	it.each([
		'background: url(javascript:alert(1))',
		'width: expression(alert(1))',
		'position: fixed; top: 0; left: 0',
		'z-index: 9999',
		'width: 99999px',
		'width: 100000%',
		'transform: scale(100)',
		'width: var(--x)',
		'width: calc(100% - 1px)',
		'filter: url(#x)',
		'border: 1px solid url(x)',
	])('strips hostile style %s', (style) => {
		const out = sanitizeHtml(`<img src="/media/a.png" style="${style}">`);
		expect(out).toBe(
			'<img src="/media/a.png" style="max-width: 100%; height: auto">',
		);
	});

	it('does not let ; smuggled in values or entities add declarations', () => {
		const a = sanitizeHtml(
			'<img src="/media/a.png" style="width: 50%&#59; position: fixed">',
		);
		expect(a).not.toContain('position');
		const b = sanitizeHtml(
			'<img src="/media/a.png" style="border: 1px solid red; background: url(a;b)">',
		);
		expect(b).not.toContain('url');
		expect(b).not.toContain('background');
		const c = sanitizeHtml(
			'<img src="/media/a.png" style="WIDTH: 50%; POSITION: FIXED; Z-INDEX: 5">',
		);
		expect(c).toBe(
			'<img src="/media/a.png" style="width: 50%; max-width: 100%; height: auto">',
		);
	});

	it('cannot break out of the style attribute', () => {
		const out = sanitizeHtml(
			'<img src="/media/a.png" style="width: 50%&quot; onerror=&quot;alert(1)">',
		);
		expect(out).not.toMatch(/onerror/);
	});

	it('allows figure and figcaption with class only', () => {
		expect(
			sanitizeHtml(
				'<figure class="a" id="b"><figcaption class="c" style="x:y">t</figcaption></figure>',
			),
		).toBe('<figure class="a"><figcaption class="c">t</figcaption></figure>');
	});
});

describe('sanitizeHtml YouTube', () => {
	it.each([
		`https://www.youtube-nocookie.com/embed/${YT_ID}`,
		`https://www.youtube.com/embed/${YT_ID}?autoplay=1`,
		`https://youtube.com/embed/${YT_ID}`,
		`https://youtu.be/${YT_ID}`,
	])('rebuilds a valid embed from %s', (src) => {
		expect(sanitizeHtml(`<iframe src="${src}"></iframe>`)).toBe(YT_OUT);
	});

	it('unwraps the editor wrapper div and never double-wraps', () => {
		expect(
			sanitizeHtml(
				`<div data-youtube-video class="x"><iframe src="https://www.youtube-nocookie.com/embed/${YT_ID}"></iframe></div>`,
			),
		).toBe(YT_OUT);
	});

	it('discards every authored iframe attribute', () => {
		const out = sanitizeHtml(
			`<iframe src="https://www.youtube.com/embed/${YT_ID}" onload="alert(1)" srcdoc="<script>x</script>" sandbox allow="camera; microphone" style="position:fixed" width="9999" class="evil"></iframe>`,
		);
		expect(out).toBe(YT_OUT);
	});

	it('drops iframe children', () => {
		expect(
			sanitizeHtml(
				`<iframe src="https://www.youtube.com/embed/${YT_ID}"><script>alert(1)</script></iframe>`,
			),
		).toBe(YT_OUT);
	});

	it.each([
		'https://evil.test/embed/' + YT_ID,
		`https://www.youtube.com@evil.com/embed/${YT_ID}`,
		`https://user:pw@www.youtube.com/embed/${YT_ID}`,
		`https://youtube.com.evil.com/embed/${YT_ID}`,
		`https://evilyoutube.com/embed/${YT_ID}`,
		`https://www.youtube.com.evil.com/embed/${YT_ID}`,
		`http://www.youtube.com/embed/${YT_ID}`,
		`//www.youtube.com/embed/${YT_ID}`,
		`javascript:alert(1)//www.youtube.com/embed/${YT_ID}`,
		`data:text/html,<script>alert(1)</script>`,
		'https://www.youtube.com/embed/short',
		'https://www.youtube.com/embed/' + YT_ID + 'x',
		'https://www.youtube.com/embed/aaaaaaaaa"o',
		'https://www.youtube.com/embed/../../evil',
		'https://www.youtube.com/watch?v=' + YT_ID,
		`https://www.youtube.com:8443/embed/${YT_ID}`,
		`https://www.youtube.com\\@evil.com/embed/${YT_ID}`,
		'',
	])('drops iframe with src %s', (src) => {
		expect(sanitizeHtml(`<p>a</p><iframe src="${src}"></iframe>`)).toBe(
			'<p>a</p>',
		);
	});

	it('drops an iframe without src', () => {
		expect(sanitizeHtml('<iframe></iframe>')).toBe('');
	});

	it('handles uppercase tag and attribute names', () => {
		expect(
			sanitizeHtml(
				`<IFRAME SRC="https://www.youtube.com/embed/${YT_ID}"></IFRAME>`,
			),
		).toBe(YT_OUT);
	});
});

describe('excerpt with media', () => {
	it('ignores images and iframes', () => {
		const html = sanitizeHtml(
			`<p>${'Practice is every Monday and Wednesday at the gym. '.repeat(2)}</p><img src="/media/a.png" alt="SECRET ALT"><iframe src="https://www.youtube.com/embed/${YT_ID}"></iframe>`,
		);
		expect(toPlainText(html)).not.toContain('SECRET');
		expect(toPlainText(html)).not.toContain('YouTube');
		expect(toDescription(html)).toMatch(/^Practice is every Monday/);
	});
});
