<?php
// Run: php wordpress/tests/herobase-media-test.php [--render fixture.html]
define( 'ABSPATH', __DIR__ . '/' );
$state = array( 'admin' => false, 'singular' => true, 'id' => 17, 'mode' => 'spa', 'home' => 'https://herobase.io/', 'slug' => 'media' );
$hooks = array();
$post  = (object) array( 'ID' => 17, 'post_name' => 'media' );
function is_admin() { global $state; return $state['admin']; }
function is_singular( $type = '' ) { global $state; return $state['singular']; }
function get_queried_object_id() { global $state; return $state['id']; }
function get_post( $id ) { global $state; return (object) array( 'ID' => $id, 'post_name' => $state['slug'] ); }
function home_url( $path = '/' ) { global $state; return $state['home']; }
function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
function get_post_meta( $id, $key, $single ) { global $state; return $state['mode']; }
function add_filter( $name, $fn, $priority = 10 ) { global $hooks; $hooks[ $name ] = $fn; }
function add_action( $name, $fn, $priority = 10 ) { add_filter( $name, $fn, $priority ); }
require dirname( __DIR__ ) . '/mu-plugins/vets-herobase-media.php';

if ( isset( $argv[1] ) && '--render' === $argv[1] ) {
	$content = (string) file_get_contents( 'php://stdin' );
	$out = call_user_func( $hooks['the_content'], $content );
	ob_start();
	if ( isset( $hooks['wp_footer'] ) ) { call_user_func( $hooks['wp_footer'] ); }
	$footer = ob_get_clean();
	echo str_replace( '</body>', $footer . '</body>', $out );
	exit;
}

$checks = 0;
function check( $ok, $message ) {
	global $checks;
	++$checks;
	if ( ! $ok ) {
		fwrite( STDERR, "FAIL: $message\n" );
		exit( 1 );
	}
}
function render( $html ) {
	global $hooks;
	return call_user_func( $hooks['the_content'], $html );
}
function footer() {
	global $hooks;
	if ( ! isset( $hooks['wp_footer'] ) ) { return ''; }
	ob_start();
	call_user_func( $hooks['wp_footer'] );
	return ob_get_clean();
}

$before = file_get_contents( __DIR__ . '/fixtures/herobase-media-before.html' );
check( false === strpos( $before, '<video' ), 'fixture starts without videos' );
$after = render( $before );
$dom = new DOMDocument();
libxml_use_internal_errors( true );
$dom->loadHTML( '<?xml encoding="utf-8" ?>' . $after, LIBXML_NONET );
libxml_clear_errors();
check( 1 === $dom->getElementsByTagName( 'video' )->length, 'one video player' );
check( 0 === $dom->getElementsByTagName( 'audio' )->length, 'no audio files with an unexpected content type are added' );
$urls = array();
foreach ( $dom->getElementsByTagName( 'source' ) as $s ) { $urls[] = $s->getAttribute( 'src' ); }
check( array( '/hero-explainer-edited.mp4' ) === $urls, 'only the verified explainer file is added' );
check( false === strpos( $after, 'files.manuscdn.com' ), 'no external media files are added' );
$heading = strpos( $after, 'HERO Ecosystem Explainer</h2>' );
$featured = strpos( $after, 'Featured: Vets2Hero Music Video' );
$video = strpos( $after, '<video' );
check( false !== $heading && $heading < $video && $video < $featured, 'the video is under the ecosystem explainer heading' );
check( false === strpos( $after, 'No content yet' ), 'generic empty message removed' );
check( false !== strpos( $after, '<h3>Community uploads</h3>' ), 'empty state is limited to community uploads' );
check( 1 === $dom->getElementsByTagName( 'h1' )->length, 'original H1 kept' );
check( false !== strpos( $after, 'Upload Content' ) && false !== strpos( $after, 'Share NFT' ), 'community controls kept' );
check( $after === render( $after ), 'transformation is idempotent' );
check( '<p>Infinite money printer</p>' === render( '<p>Infinite money printer</p>' ), 'unrelated markup unchanged' );
$linked = 0;
foreach ( $dom->getElementsByTagName( 'a' ) as $a ) {
	if ( in_array( $a->getAttribute( 'href' ), $urls, true ) ) { ++$linked; }
}
check( 1 === $linked, 'direct media link is available without JavaScript' );
check( '' === footer(), 'no runtime script is emitted' );
$existing = $before . '<a href="/hero-explainer-edited.mp4">existing</a>';
check( false === strpos( render( $existing ), '<video' ), 'an existing explainer is not duplicated' );

$cases = array(
	'another page'       => array( 'slug' => 'ecosystem' ),
	'another site'       => array( 'home' => 'https://example.com/' ),
	'new WordPress theme'=> array( 'mode' => 'herobase' ),
	'no canvas mode'     => array( 'mode' => '' ),
	'admin'              => array( 'admin' => true ),
	'archive or feed'    => array( 'singular' => false ),
	'related post loop'  => array( 'id' => 18 ),
);
$initial = $state;
foreach ( $cases as $name => $change ) {
	$state = array_merge( $initial, $change );
	check( $before === render( $before ), "$name content unchanged" );
	if ( 'related post loop' !== $name ) {
		check( '' === footer(), "$name has no script" );
	}
}
$state = $initial;
echo "PASS: $checks checks\n";
