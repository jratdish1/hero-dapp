<?php
/**
 * Wave 1C t330u offline test for the vets-canvas SPA-shell feedback-loop guard.
 * Each simulated page view runs in a fresh PHP process (like PHP-FPM), sharing option/transient state through a JSON file.
 * The shell source "/" returns the previously rendered WordPress page (shell + WP content + one GeneratePress footer pair),
 * exactly like the live C30 split loop.
 * Usage: php test-spa-shell-loop.php <vets-canvas.php> <captured live homepage html> <dapp index.html>
 */
if ( isset( $argv[1] ) && '--step' === $argv[1] ) {
	// child: --step <plugin> <state.json> <src_html_file> <mode:fetch|transient-only>
	define( 'ABSPATH', __DIR__ );
	$statef = $argv[3];
	$st = file_exists( $statef ) ? json_decode( file_get_contents( $statef ), true ) : array( 'opts' => array(), 'trans' => array() );
	$GLOBALS['st'] = $st;
	function add_filter() {} function add_action() {} function remove_action() {}
	function get_option( $k, $d = false ) { return array_key_exists( $k, $GLOBALS['st']['opts'] ) ? $GLOBALS['st']['opts'][ $k ] : $d; }
	function update_option( $k, $v, $a = null ) { $GLOBALS['st']['opts'][ $k ] = $v; return true; }
	function get_transient( $k ) { return array_key_exists( $k, $GLOBALS['st']['trans'] ) ? $GLOBALS['st']['trans'][ $k ] : false; }
	function set_transient( $k, $v, $t = 0 ) { $GLOBALS['st']['trans'][ $k ] = $v; return true; }
	function is_admin() { return false; }
	class WP_Error {}
	function is_wp_error( $x ) { return $x instanceof WP_Error; }
	function wp_remote_get( $u, $a = array() ) { $GLOBALS['st']['last_request'] = array( 'url' => $u, 'args' => $a ); return array( 'body' => file_get_contents( $GLOBALS['argv'][4] ) ); }
	function wp_remote_retrieve_body( $r ) { return $r['body']; }
	function wp_remote_retrieve_response_code( $r ) { return 200; }
	function wp_remote_retrieve_header( $r, $h ) { return ''; }
	define( 'MINUTE_IN_SECONDS', 60 );
	require $argv[2];
	$shell = vets_canvas_spa_shell();
	file_put_contents( $statef, json_encode( $GLOBALS['st'] ) );
	echo json_encode( $shell );
	exit( 0 );
}

$plugin = realpath( $argv[1] ); $live = file_get_contents( $argv[2] ); $dapp = file_get_contents( $argv[3] );
$work = sys_get_temp_dir() . '/w1c_shell_' . getmypid(); @mkdir( $work );
$footer = "\n  <script type=\"speculationrules\">\n{\"prefetch\":[]}\n</script>\n<script id=\"generate-a11y\">\n!function(){}();\n</script>\n";
function render_wp_page( $shell ) {
	global $footer;
	$body = str_replace( '<!--VETS_WP_CONTENT-->', '<main>WP home content</main>', $shell['body'] );
	return "<!DOCTYPE html><html><head>" . $shell['head'] . "</head><body>" . $body . $footer . "</body></html>";
}
function step( $plugin, $statef, $srcf ) {
	$cmd = escapeshellarg( PHP_BINARY ) . ' ' . escapeshellarg( __FILE__ ) . ' --step ' . escapeshellarg( $plugin ) . ' ' . escapeshellarg( $statef ) . ' ' . escapeshellarg( $srcf );
	return json_decode( shell_exec( $cmd ), true );
}
function spec( $h ) { return substr_count( (string) $h, 'speculationrules' ); }
$fail = 0;
function check( $name, $ok, $detail = '' ) { global $fail; echo ( $ok ? 'PASS ' : 'FAIL ' ) . $name . ( $detail ? " ($detail)" : '' ) . "\n"; if ( ! $ok ) { $fail++; } }

// Scenario A: src="/" (live misconfiguration), 40 refreshes, transient expired before each view.
$statef = "$work/a.json"; $srcf = "$work/a.html";
file_put_contents( $statef, json_encode( array( 'opts' => array( 'vets_canvas_spa' => json_encode( array( 'src' => 'https://origin/' ) ) ), 'trans' => array() ) ) );
file_put_contents( $srcf, $dapp );
$page = ''; $max = 0;
for ( $i = 0; $i < 40; $i++ ) {
	$st = json_decode( file_get_contents( $statef ), true ); $st['trans'] = array(); file_put_contents( $statef, json_encode( $st ) );
	$shell = step( $plugin, $statef, $srcf );
	$page = render_wp_page( $shell );
	$max = max( $max, spec( $page ) );
	file_put_contents( $srcf, $page );
}
check( 'A loop with src=/ stays bounded over 40 refreshes', $max <= 1, "max speculationrules=$max final bytes=" . strlen( $page ) );
check( 'A WP content rendered inside root', false !== strpos( $page, 'WP home content' ) );

// Scenario B: production bloated cached shell + last-good (captured live homepage) sanitized on read.
preg_match( '#<head[^>]*>(.*)</head>#is', $live, $hm ); preg_match( '#<body[^>]*>(.*)</body>#is', $live, $bm );
$bloated = array( 'head' => $hm[1], 'body' => $bm[1], 'csp' => '' );
$statef = "$work/b.json";
file_put_contents( $statef, json_encode( array( 'opts' => array( 'vets_canvas_spa' => json_encode( array( 'src' => 'https://origin/' ) ), 'vets_canvas_spa_last' => $bloated ), 'trans' => array( 'vets_spa_' . md5( 'https://origin/' ) => $bloated ) ) ) );
$shell = step( $plugin, $statef, $srcf );
check( 'B bloated cached shell sanitized on read', 0 === spec( $shell['body'] . $shell['head'] ) && false === stripos( $shell['body'], 'generate-a11y' ), 'live speculationrules=' . spec( $live ) . ' shell body bytes before=' . strlen( $bm[1] ) . ' after=' . strlen( $shell['body'] ) );

// Scenario C: src = dApp /index.html keeps the app module script and stores a clean last-good copy.
$statef = "$work/c.json"; $srcf = "$work/c.html";
file_put_contents( $statef, json_encode( array( 'opts' => array( 'vets_canvas_spa' => json_encode( array( 'src' => 'https://origin/index.html' ) ) ), 'trans' => array() ) ) );
file_put_contents( $srcf, $dapp );
$shell = step( $plugin, $statef, $srcf );
$st = json_decode( file_get_contents( $statef ), true );
check( 'C dapp shell keeps module script', false !== strpos( $shell['body'] . $shell['head'], 'type="module"' ) );
check( 'C dapp shell has placeholder', false !== strpos( $shell['body'], '<!--VETS_WP_CONTENT-->' ) );
$lg = isset( $st['opts']['vets_canvas_spa_last'] ) ? $st['opts']['vets_canvas_spa_last'] : null;
check( 'C last-good stored and clean', is_array( $lg ) && 0 === spec( $lg['body'] . $lg['head'] ) && false !== strpos( $lg['body'], '<!--VETS_WP_CONTENT-->' ) );

// Scenario D (Wave 2B t332u, Security Review HIGH thread 5062784799): TLS verification is always enabled.
$plugin_src = file_get_contents( $plugin );
check( 'D plugin never sets sslverify false', ! preg_match( '/sslverify[\'"]\s*\]\s*=\s*(false|0)/i', $plugin_src ) && false === strpos( $plugin_src, 'CURLOPT_SSL_VERIFYPEER, 0' ) );
check( 'D plugin sets sslverify true unconditionally', 1 === preg_match( '/\$args\[\'sslverify\'\]\s*=\s*true;/', $plugin_src ) );
$pin_file = dirname( $plugin ) . '/vets-canvas/origin-cert.crt';
$pin_txt = is_readable( $pin_file ) ? file_get_contents( $pin_file ) : '';
$pin_parsed = '' !== $pin_txt ? openssl_x509_parse( $pin_txt ) : false;
check( 'D pinned origin certificate present, CN=origin, no private key', is_array( $pin_parsed ) && 'origin' === ( $pin_parsed['subject']['CN'] ?? '' ) && false === strpos( $pin_txt, 'PRIVATE KEY' ), is_readable( $pin_file ) ? 'sha256=' . strtoupper( implode( ':', str_split( openssl_x509_fingerprint( $pin_txt, 'sha256' ), 2 ) ) ) : 'missing' );

// D1: tailnet IP source with legacy sslverify_off:true in the option -> verified fetch via pinned origin cert.
$statef = "$work/d1.json"; $srcf = "$work/d1.html";
file_put_contents( $statef, json_encode( array( 'opts' => array( 'vets_canvas_spa' => json_encode( array( 'src' => 'https://100.90.175.76/index.html', 'host' => 'herobase.io', 'sslverify_off' => true ) ) ), 'trans' => array() ) ) );
file_put_contents( $srcf, $dapp );
$shell = step( $plugin, $statef, $srcf );
$st = json_decode( file_get_contents( $statef ), true );
$req = isset( $st['last_request'] ) ? $st['last_request'] : array( 'url' => '', 'args' => array() );
check( 'D1 sslverify_off:true ignored, sslverify === true', array_key_exists( 'sslverify', $req['args'] ) && true === $req['args']['sslverify'], 'url=' . $req['url'] );
check( 'D1 tailnet origin fetched as https://origin with pinned certificate', 'https://origin:443/index.html' === $req['url'] && isset( $req['args']['sslcertificates'] ) && realpath( $req['args']['sslcertificates'] ) === realpath( $pin_file ) );
check( 'D1 Host header kept as herobase.io', isset( $req['args']['headers']['Host'] ) && 'herobase.io' === $req['args']['headers']['Host'] );
check( 'D1 dapp shell still parsed', false !== strpos( $shell['body'], '<!--VETS_WP_CONTENT-->' ) );

// D2: any other https source -> sslverify true, system CA bundle (no pin), URL unchanged.
$statef = "$work/d2.json"; $srcf = "$work/d2.html";
file_put_contents( $statef, json_encode( array( 'opts' => array( 'vets_canvas_spa' => json_encode( array( 'src' => 'https://shell.example/index.html', 'sslverify_off' => true ) ) ), 'trans' => array() ) ) );
file_put_contents( $srcf, $dapp );
step( $plugin, $statef, $srcf );
$st = json_decode( file_get_contents( $statef ), true );
$req = isset( $st['last_request'] ) ? $st['last_request'] : array( 'url' => '', 'args' => array() );
check( 'D2 other https source keeps sslverify === true and URL unchanged', true === ( $req['args']['sslverify'] ?? null ) && 'https://shell.example/index.html' === $req['url'] && ! isset( $req['args']['sslcertificates'] ) );

echo $fail ? "RESULT FAIL ($fail)\n" : "RESULT PASS\n";
exit( $fail ? 1 : 0 );
