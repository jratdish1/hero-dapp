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
$video_count = static function ( $html ) {
	$d = new DOMDocument();
	libxml_use_internal_errors( true );
	$d->loadHTML( '<?xml encoding="utf-8" ?>' . $html, LIBXML_NONET );
	libxml_clear_errors();
	return $d->getElementsByTagName( 'video' )->length;
};
$plain_links = array(
	'anchor'       => '<a href="/hero-explainer-edited.mp4">existing link</a>',
	'plain text'   => '<p>See /hero-explainer-edited.mp4</p>',
	'comment'      => '<!-- <video src="/hero-explainer-edited.mp4"></video> -->',
	'other video'  => '<video src="/tokenomics_video.mp4"></video>',
	'other host'   => '<video src="https://example.com/hero-explainer-edited.mp4"></video>',
	'audio link'   => '<audio><source src="/hero-explainer-edited.mp4"></audio>',
	'marker text'  => '<p>data-vets-media="1"</p>',
);
foreach ( $plain_links as $name => $extra ) {
	$out = render( $before . $extra );
	$expected = in_array( $name, array( 'other video', 'other host' ), true ) ? 2 : 1;
	check( $expected === $video_count( $out ) && 1 === substr_count( $out, '<div data-vets-media="1">' ), "$name does not prevent adding the explainer" );
}
$existing_videos = array(
	'video src'          => '<video controls src="/hero-explainer-edited.mp4"></video>',
	'source src'         => '<video><source type="video/mp4" src="/hero-explainer-edited.mp4"></video>',
	'single quotes'      => "<VIDEO><SOURCE SRC='/hero-explainer-edited.mp4'></VIDEO>",
	'absolute URL'       => '<video src="https://herobase.io/hero-explainer-edited.mp4?v=1"></video>',
	'protocol-relative'  => '<video><source src="//www.herobase.io/hero-explainer-edited.mp4"></video>',
);
foreach ( $existing_videos as $name => $extra ) {
	$out = render( $before . $extra );
	check( 1 === $video_count( $out ) && false === strpos( $out, '<div data-vets-media="1">' ), "$name prevents a duplicate explainer" );
}

$initial_uri = $_SERVER['REQUEST_URI'] ?? null;
foreach ( array( '/media', '/media/', '/media?utm_source=test', '/media/?utm_source=test&x=1' ) as $uri ) {
	$_SERVER['REQUEST_URI'] = $uri;
	check( $after === render( $before ), "$uri gets the same media content" );
}
$initial = $state;
$state = array_merge( $initial, array( 'singular' => false, 'id' => 0 ) );
$_SERVER['REQUEST_URI'] = '/media/unknown/';
check( $before === render( $before ), 'unknown media subpath is unchanged' );
$state = $initial;
if ( null === $initial_uri ) { unset( $_SERVER['REQUEST_URI'] ); } else { $_SERVER['REQUEST_URI'] = $initial_uri; }

$caption = '<p>Quick overview of the HERO ecosystem — Built for Veterans, by Veterans</p>';
check( false !== strpos( $before, $caption ), 'fixture contains the anchor paragraph' );
$missing = str_replace( $caption, '<p>Edited overview.</p>', $before );
$missing_out = render( $missing );
check( 0 === $video_count( $missing_out ), 'missing anchor paragraph does not insert a video elsewhere' );
$expected_missing = str_replace(
	array( '<h3>No content yet</h3>', '<p>Be the first to share something with the HERO community!</p>' ),
	array( '<h3>Community uploads</h3>', '<p>Videos and songs are available above. This section is for content shared by the HERO community.</p>' ),
	$missing
);
check( $expected_missing === $missing_out, 'missing anchor paragraph changes only the community-upload wording' );
check( '<p>Edited media page</p>' === render( '<p>Edited media page</p>' ), 'a completely rewritten page is unchanged' );

$state = array_merge( $initial, array( 'singular' => false, 'id' => 0 ) );
$_SERVER['REQUEST_URI'] = '/wp-json/wp/v2/pages/17';
check( $before === render( $before ), 'WordPress REST route without a singular page is unchanged' );
$state = $initial;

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
$probe = shell_exec( escapeshellarg( PHP_BINARY ) . ' ' . escapeshellarg( __DIR__ . '/fixtures/rest-probe.php' ) . ' 2>&1' );
check( 'REST probe: unchanged' === trim( (string) $probe ), 'REST request is unchanged even if the media page is queried: ' . (string) $probe );
echo "PASS: $checks checks\n";
