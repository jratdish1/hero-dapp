<?php
/**
 * Plugin Name: VETS Canvas (design-parity pages)
 * Description: C30 (2026-12-05, RYZE - WordPress). Renders a page whose design was ported verbatim from the pre-WordPress site:
 *   the page's post_content (one Custom HTML block) is the original <body>, meta _vets_canvas_head holds the original <head> assets
 *   (title/description/canonical/robots/OG come from Yoast via wp_head). Theme CSS/JS is not loaded on these pages so the design is identical.
 *   Meta _vets_canvas_mode = "static" (full HTML body) or "spa" (body is the app shell; WordPress content sits inside #root for crawlers/no-JS).
 */
defined( 'ABSPATH' ) || exit;

function vets_canvas_id() {
	if ( is_admin() || ! is_singular() ) { return 0; }
	$id = get_queried_object_id();
	return ( $id && '' !== (string) get_post_meta( $id, '_vets_canvas_head', true ) ) ? $id : 0;
}
add_filter( 'template_include', function ( $t ) {
	return vets_canvas_id() ? __DIR__ . '/vets-canvas/template.php' : $t;
}, 99 );
add_action( 'wp', function () {
	if ( ! vets_canvas_id() ) { return; }
	add_filter( 'show_admin_bar', '__return_false' );
	remove_action( 'wp_head', 'print_emoji_detection_script', 7 );
	remove_action( 'wp_print_styles', 'print_emoji_styles' );
	remove_action( 'wp_head', 'rsd_link' );
	remove_action( 'wp_head', 'wlwmanifest_link' );
	remove_action( 'wp_head', 'wp_generator' );
	remove_action( 'wp_head', 'generate_add_viewport', 1 ); // the original head already has a viewport meta
	remove_action( 'wp_enqueue_scripts', 'wp_enqueue_global_styles' );
	remove_action( 'wp_footer', 'wp_enqueue_global_styles', 1 );
	remove_action( 'wp_body_open', 'wp_global_styles_render_svg_filters' );
	if ( 'spa' === get_post_meta( vets_canvas_id(), '_vets_canvas_mode', true ) ) {
		add_filter( 'vets_sf_chrome', '__return_false' ); // the app ships its own footer subscribe + chat
		$sh = vets_canvas_spa_shell();
		if ( ! empty( $sh['csp'] ) && ! headers_sent() ) { header( 'Content-Security-Policy: ' . str_replace( array( "\r", "\n" ), '', $sh['csp'] ) ); } // same CSP as the app's own pages
	}
} );
/* The original page's JSON-LD is kept in _vets_canvas_head, so Yoast's schema graph is not duplicated on canvas pages. */
add_filter( 'wpseo_json_ld_output', function ( $d ) { return vets_canvas_id() && get_post_meta( vets_canvas_id(), '_vets_canvas_has_ld', true ) ? false : $d; } );
add_action( 'wp_enqueue_scripts', function () {
	if ( ! vets_canvas_id() ) { return; }
	foreach ( wp_styles()->queue as $h ) { wp_dequeue_style( $h ); }
	foreach ( wp_scripts()->queue as $h ) { wp_dequeue_script( $h ); }
}, 9999 );
/*
 * SPA shell: fetched live from the app (option vets_canvas_spa = {"src":"http://127.0.0.1:3101/","host":"valorpeptides.net"}) and cached 5 min,
 * so a redeploy of the app (new hashed bundle names) is picked up automatically. Last good copy kept in option vets_canvas_spa_last.
 */
/* Locate <div id="root"> … its matching </div> (balanced, so prerendered markup inside #root is handled). */
function vets_canvas_root_span( $html ) {
	$a = strpos( $html, '<div id="root">' );
	if ( false === $a ) { return null; }
	if ( ! preg_match_all( '#<(/?)div\b[^>]*>#i', $html, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE, $a ) ) { return null; }
	$d = 0;
	foreach ( $m as $t ) {
		$d += ( '/' === $t[1][0] ) ? -1 : 1;
		if ( 0 === $d ) { return array( $a, $t[0][1] + strlen( $t[0][0] ) ); }
	}
	return null;
}
function vets_canvas_root_replace( $html ) {
	$sp = vets_canvas_root_span( $html );
	return $sp ? substr( $html, 0, $sp[0] ) . '<div id="root"><!--VETS_WP_CONTENT--></div>' . substr( $html, $sp[1] ) : $html;
}


/*
 * Wave 1C t330u (Sat 12/26/2026): stop the SPA-shell feedback loop.
 * Live herobase.io homepage grew to ~2.3 MB because vets_canvas_spa.src pointed at https://100.90.175.76/ (Host herobase.io).
 * Since the C30 split, "/" on vds-s is proxied back to this WordPress, so every shell refresh re-fetched the WordPress-rendered
 * page, which already contained the previous shell plus one more GeneratePress wp_footer pair
 * (<script type="speculationrules"> + <script id="generate-a11y">). 1,312 copies accumulated.
 * Guard: strip WordPress/GeneratePress footer output from any fetched or cached shell, and reject a shell that still carries it.
 * Apply note: also point option vets_canvas_spa.src at the dApp shell file https://100.90.175.76/index.html (not proxied to WP),
 * and delete the bloated transient + vets_canvas_spa_last. See ops/herobase-wp-t330u/README.md. Not applied by this PR.
 */
function vets_canvas_strip_wp_footer( $html ) {
	$html = (string) $html;
	$html = preg_replace( '#<script\b[^>]*\btype=["\']speculationrules["\'][^>]*>.*?<\/script>\s*#is', '', $html );
	$html = preg_replace( '#<script\b[^>]*\bid=["\']generate-a11y["\'][^>]*>.*?<\/script>\s*#is', '', $html );
	// Cloudflare injects its challenge precursor script into proxied HTML; it is not part of the app shell.
	$html = preg_replace( '#<script\b[^>]*>\s*window\.__CF\$cv\$params.*?<\/script>\s*#is', '', $html );
	return $html;
}
function vets_canvas_shell_is_clean( $c ) {
	if ( ! is_array( $c ) ) { return false; }
	$joined = (string) ( $c['head'] ?? '' ) . (string) ( $c['body'] ?? '' );
	return false === stripos( $joined, 'speculationrules' ) && false === stripos( $joined, 'generate-a11y' );
}
function vets_canvas_shell_sanitize( $c ) {
	if ( ! is_array( $c ) ) { return $c; }
	foreach ( array( 'head', 'body' ) as $k ) {
		if ( isset( $c[ $k ] ) ) { $c[ $k ] = vets_canvas_strip_wp_footer( $c[ $k ] ); }
	}
	return $c;
}

/*
 * Wave 2B t332u: verified TLS to the tailnet dApp origin.
 * vds-s (100.90.175.76) serves a self-signed certificate with CN=origin and no subjectAltName, which is why the
 * stored option used sslverify_off. Instead of disabling verification, a fetch of https://100.90.175.76/... is sent as
 * https://origin/... with that origin certificate pinned as the only trust anchor (sslcertificates) and the name
 * "origin" mapped to 100.90.175.76 for this request only (CURLOPT_RESOLVE). Peer and hostname verification both stay on,
 * so only a server holding the pinned origin certificate's key is accepted. The Host header (herobase.io) is unchanged.
 * If the pinned certificate file is missing, the original URL is fetched with normal verification (fails closed).
 * Other https sources are verified against the system CA bundle as usual.
 */
function vets_canvas_pin_tailnet_origin( &$url, &$args ) {
	$parts = parse_url( (string) $url );
	if ( ! is_array( $parts ) || 'https' !== strtolower( (string) ( $parts['scheme'] ?? '' ) ) || '100.90.175.76' !== ( $parts['host'] ?? '' ) ) { return false; }
	$pin = __DIR__ . '/vets-canvas/origin-cert.crt';
	if ( ! is_readable( $pin ) ) { return false; }
	$port = isset( $parts['port'] ) ? (int) $parts['port'] : 443;
	$url  = 'https://origin:' . $port . ( $parts['path'] ?? '/' ) . ( isset( $parts['query'] ) ? '?' . $parts['query'] : '' );
	$args['sslcertificates'] = $pin;
	$GLOBALS['vets_canvas_tailnet_resolve'] = 'origin:' . $port . ':100.90.175.76';
	return true;
}
function vets_canvas_resolve_tailnet_origin( $handle ) {
	if ( ! empty( $GLOBALS['vets_canvas_tailnet_resolve'] ) && defined( 'CURLOPT_RESOLVE' ) && ( is_resource( $handle ) || $handle instanceof CurlHandle ) ) {
		curl_setopt( $handle, CURLOPT_RESOLVE, array( $GLOBALS['vets_canvas_tailnet_resolve'] ) );
	}
}

function vets_canvas_spa_shell() {
	static $memo = null;
	if ( null !== $memo ) { return $memo; }
	$cfg = json_decode( (string) get_option( 'vets_canvas_spa', '' ), true );
	if ( empty( $cfg['src'] ) ) { return $memo = array( 'head' => '', 'body' => '<div id="root"><!--VETS_WP_CONTENT--></div>' ); }
	$key = 'vets_spa_' . md5( $cfg['src'] );
	$c   = get_transient( $key );
	if ( is_array( $c ) ) { return $memo = vets_canvas_shell_sanitize( $c ); }
	$args = array( 'timeout' => 4, 'redirection' => 0, 'headers' => array( 'User-Agent' => 'vets-canvas/1.0', 'Accept' => 'text/html' ) );
	if ( ! empty( $cfg['host'] ) ) { $args['headers']['Host'] = $cfg['host']; }
	// Wave 2B t332u (Security Review HIGH, thread 5062784799): TLS certificate verification is always on.
	// The legacy option key sslverify_off is ignored and can no longer disable verification.
	$args['sslverify'] = true;
	$fetch_url         = $cfg['src'];
	$pinned            = vets_canvas_pin_tailnet_origin( $fetch_url, $args );
	if ( $pinned ) { add_action( 'http_api_curl', 'vets_canvas_resolve_tailnet_origin', 10, 1 ); }
	$r = wp_remote_get( $fetch_url, $args );
	if ( $pinned ) { remove_action( 'http_api_curl', 'vets_canvas_resolve_tailnet_origin', 10 ); }
	$h = is_wp_error( $r ) ? '' : (string) wp_remote_retrieve_body( $r );
	$c = null;
	if ( 200 === (int) wp_remote_retrieve_response_code( $r ) && preg_match( '#<head[^>]*>(.*)</head>#is', $h, $hm ) && preg_match( '#<body[^>]*>(.*)</body>#is', $h, $bm ) && null !== vets_canvas_root_span( $bm[1] ) ) {
		$head = $hm[1];
		foreach ( array( '#<title\b[^>]*>.*?</title>#is', '#<meta\s[^>]*name=["\'](description|robots|twitter:[^"\']*)["\'][^>]*>#is', '#<meta\s[^>]*property=["\'](og:[^"\']*|article:[^"\']*)["\'][^>]*>#is', '#<link\s[^>]*rel=["\']canonical["\'][^>]*>#is', '#<meta\s[^>]*charset[^>]*>#is', '#<meta\s[^>]*name=["\']viewport["\'][^>]*>#is', '#<script[^>]*application/ld\+json[^>]*>.*?</script>#is' ) as $re ) {
			$head = preg_replace( $re, '', $head );
		}
		$c = vets_canvas_shell_sanitize( array( 'head' => trim( $head ), 'body' => vets_canvas_root_replace( $bm[1] ), 'csp' => (string) wp_remote_retrieve_header( $r, 'content-security-policy' ) ) );
		// A shell fetched from WordPress itself (feedback loop) is never stored as the last-good copy.
		if ( vets_canvas_shell_is_clean( $c ) ) {
			update_option( 'vets_canvas_spa_last', $c, false );
		} else {
			$c = null;
		}
	}
	if ( ! $c ) { $c = vets_canvas_shell_sanitize( get_option( 'vets_canvas_spa_last' ) ); }
	if ( $c && ! vets_canvas_shell_is_clean( $c ) ) { $c = null; }
	if ( ! is_array( $c ) ) { $c = array( 'head' => '', 'body' => '<div id="root"><!--VETS_WP_CONTENT--></div>' ); }
	set_transient( $key, $c, 5 * MINUTE_IN_SECONDS );
	return $memo = $c;
}

/* The original HTML is stored as a Custom HTML block; strip block delimiters and run shortcodes only (no wpautop/texturize). */
function vets_canvas_body( $id ) {
	if ( 'spa' === get_post_meta( $id, '_vets_canvas_mode', true ) ) {
		// App shell from the original site; the editable WordPress content is rendered inside #root (crawlers / no-JS), the app then mounts over it.
		$sh    = vets_canvas_spa_shell();
		$shell = $sh['body'];
		$wpc   = apply_filters( 'the_content', get_post_field( 'post_content', $id, 'raw' ) );
		return str_replace( '<!--VETS_WP_CONTENT-->', $wpc, $shell );
	}
	$c = (string) get_post_field( 'post_content', $id, 'raw' );
	$c = preg_replace( '/<!--\s*\/?wp:[^>]*-->/', '', $c );
	return do_shortcode( $c );
}
