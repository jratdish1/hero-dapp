<?php
/**
 * HERO Mission Control theme.
 *
 * inc/facts.json, inc/icons.json, assets/js/coin.js, assets/js/site.js, assets/js/i18n, assets/css/landing.css, assets/css/notice.css,
 * the fonts and the art are generated from the React app by wordpress/build.mjs. Edit them there.
 */
defined( 'ABSPATH' ) || exit;

require __DIR__ . '/inc/settings.php';
require __DIR__ . '/inc/blocks.php';
require __DIR__ . '/inc/fees.php';
require __DIR__ . '/inc/markup.php';
require __DIR__ . '/inc/pages.php';
require __DIR__ . '/inc/setup.php';

function hero_facts(): array {
	static $facts = null;
	return $facts ??= json_decode( (string) file_get_contents( __DIR__ . '/inc/facts.json' ), true );
}

/** Version by file time, so a new upload is never hidden by an old cached copy. */
function hero_asset( string $file ): array {
	$path = get_theme_file_path( $file );
	return array( get_theme_file_uri( $file ), is_readable( $path ) ? (string) filemtime( $path ) : '1' );
}

add_action( 'after_setup_theme', function () {
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'responsive-embeds' );
	add_theme_support( 'editor-styles' );
	add_editor_style( array( 'assets/css/landing.css', 'assets/css/theme.css' ) );
	remove_theme_support( 'core-block-patterns' );
	// Small inline scripts the site doesn't need, and which its security headers may block.
	remove_action( 'wp_head', 'print_emoji_detection_script', 7 );
	remove_action( 'wp_print_styles', 'print_emoji_styles' );
	remove_action( 'wp_enqueue_scripts', 'wp_enqueue_emoji_styles' );
	add_filter( 'wp_speculation_rules_configuration', '__return_null' );
} );

add_action( 'wp_enqueue_scripts', function () {
	foreach ( array( 'notice', 'landing', 'theme' ) as $name ) {
		[ $url, $ver ] = hero_asset( "assets/css/$name.css" );
		wp_enqueue_style( "hero-$name", $url, array(), $ver );
	}
	// Day or night, and language. In the head and not deferred: it has to run before the page is drawn.
	// It asks for the word lists with its own version number, so a new list has to change that number too.
	[ $url ] = hero_asset( 'assets/js/site.js' );
	$ver     = (string) max( array_map( 'filemtime', array( get_theme_file_path( 'assets/js/site.js' ), ...(array) glob( get_theme_file_path( 'assets/js/i18n/*.json' ) ) ) ) );
	wp_enqueue_script( 'hero-site', $url, array(), $ver, array( 'in_footer' => false ) );
} );

add_action( 'init', function () {
	[ $url, $ver ] = hero_asset( 'assets/js/view.js' );
	wp_register_script( 'hero-view', $url, array(), $ver, array( 'strategy' => 'defer', 'in_footer' => true ) );
	[ $url, $ver ] = hero_asset( 'assets/js/editor.js' );
	wp_register_script( 'hero-editor', $url, array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-server-side-render' ), $ver, true );
	wp_add_inline_script( 'hero-editor', 'window.heroBlocks=' . wp_json_encode( hero_block_defs() ) . ';', 'before' );

	foreach ( array(
		array( 'core/group', 'hero-panel', 'Panel band' ),
		array( 'core/group', 'hero-earth', 'Mission band' ),
		array( 'core/list', 'hero-steps', 'Big numbers' ),
		array( 'core/list', 'hero-rows', 'Ruled rows' ),
		array( 'core/paragraph', 'hero-lead', 'Lead' ),
		array( 'core/paragraph', 'hero-warning', 'Warning' ),
	) as [ $block, $name, $label ] ) {
		register_block_style( $block, array( 'name' => $name, 'label' => $label ) );
	}
} );

/** A page that starts with its own title block doesn't need the automatic one. */
add_filter( 'render_block_core/post-title', function ( $html ) {
	$post = get_post();
	return $post && is_page() && preg_match( '#<!-- wp:(hero/(page-head|coin)|heading \{[^}]*"level":1)#', $post->post_content ) ? '' : $html;
} );

/** Basic search and share tags for sites without Yoast. With Yoast on, Yoast does this. */
add_action( 'wp_head', function () {
	if ( defined( 'WPSEO_VERSION' ) || ! is_singular() ) {
		return;
	}
	$desc = (string) get_post_meta( get_the_ID(), '_yoast_wpseo_metadesc', true );
	$desc = $desc ?: ( has_excerpt() ? get_the_excerpt() : '' );
	if ( $desc ) {
		printf( '<meta name="description" content="%1$s"><meta property="og:description" content="%1$s">' . "\n", esc_attr( $desc ) );
	}
	printf(
		'<meta property="og:title" content="%s"><meta property="og:type" content="%s"><meta property="og:url" content="%s"><meta property="og:image" content="%s"><meta name="twitter:card" content="summary_large_image">' . "\n",
		esc_attr( wp_get_document_title() ), is_single() ? 'article' : 'website', esc_url( get_permalink() ), esc_url( hero_share_image() )
	);
}, 5 );
add_filter( 'pre_get_document_title', function ( $title ) {
	$own = ! defined( 'WPSEO_VERSION' ) && is_singular() ? (string) get_post_meta( get_queried_object_id(), '_yoast_wpseo_title', true ) : '';
	return $own ? esc_html( $own ) : $title; // WordPress prints this one as it comes.
} );

function hero_share_image(): string {
	return ( is_single() ? (string) get_the_post_thumbnail_url( null, 'large' ) : '' ) ?: get_theme_file_uri( 'assets/img/share.jpg' );
}
/** Pages with the HERO design share one picture made for sharing, not whatever image happens to be attached. */
foreach ( array( 'wpseo_opengraph_image', 'wpseo_twitter_image' ) as $hook ) {
	add_filter( $hook, fn( $img ) => is_page() && get_post_meta( get_queried_object_id(), HERO_BACKUP, true ) ? hero_share_image() : $img );
}

/**
 * The same Google Analytics tag the old pages have. Only on the real site, so test copies don't add to the counts.
 * It counts nothing until the site's security header allows Google. See "Visitor counts" in wordpress/README.md.
 */
add_action( 'wp_enqueue_scripts', function () {
	$id = hero_option( 'ga' );
	if ( ! $id || 'herobase.io' !== wp_parse_url( home_url(), PHP_URL_HOST ) || is_user_logged_in() ) {
		return;
	}
	[ $url, $ver ] = hero_asset( 'assets/js/ga.js' );
	wp_enqueue_script( 'hero-ga', $url, array(), $ver, array( 'in_footer' => true ) );
	wp_enqueue_script( 'hero-gtag', 'https://www.googletagmanager.com/gtag/js?id=' . rawurlencode( $id ), array( 'hero-ga' ), null, array( 'strategy' => 'async', 'in_footer' => true ) ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
} );
/** Every address the Copy buttons may copy. */
function hero_addresses(): array {
	$f = hero_facts();
	return array_values( array_unique( array_merge( array_column( $f['contracts'], 2 ), ...array_values( array_map( fn( $t ) => array_column( $t['at'], 1 ), $f['tokens'] ) ) ) ) );
}

/** Values the scripts need, on their own tags. The site's security headers don't allow inline scripts, and page markup can't be trusted. */
add_filter( 'script_loader_tag', function ( $tag, $handle ) {
	$data = array(
		'hero-ga'   => fn() => 'data-id="' . esc_attr( hero_option( 'ga' ) ) . '"',
		'hero-view' => fn() => 'data-coin="' . esc_url( implode( '?ver=', hero_asset( 'assets/js/coin.js' ) ) ) . '" data-addresses="' . esc_attr( implode( ' ', hero_addresses() ) ) . '"',
	)[ $handle ] ?? null;
	return $data ? str_replace( ' src=', ' ' . $data() . ' src=', $tag ) : $tag;
}, 10, 2 );

/**
 * herobase.io's security headers can block styles written into the page itself, and WordPress writes many.
 * This moves them into one file in uploads. If that can't be written, the page is left as it was.
 */
add_action( 'template_redirect', function () {
	if ( is_feed() || is_embed() || is_customize_preview() ) {
		return;
	}
	ob_start( function ( $html ) {
		if ( ! preg_match_all( '#<style\b([^>]*)>(.*?)</style>\s*#is', $html, $found, PREG_SET_ORDER ) ) {
			return $html;
		}
		$css = '';
		foreach ( $found as [ , $attrs, $rules ] ) {
			$css .= preg_match( '#\bmedia=["\']?(?!all\b)([^"\'>]+)#i', $attrs, $m ) ? "@media {$m[1]}{{$rules}}\n" : "$rules\n";
		}
		$name = 'styles-' . substr( md5( $css ), 0, 16 ) . '.css';
		$up   = wp_upload_dir( null, false );
		$dir  = $up['basedir'] . '/hero';
		if ( ! empty( $up['error'] ) || ! wp_mkdir_p( $dir ) ) {
			return $html;
		}
		if ( ! is_file( "$dir/$name" ) ) {
			// Written beside it, then moved into place, so nobody is ever served half a file.
			$tmp = "$dir/" . wp_unique_id( getmypid() . '-' ) . '.tmp';
			if ( strlen( $css ) !== @file_put_contents( $tmp, $css ) || ! @rename( $tmp, "$dir/$name" ) ) { // phpcs:ignore
				@unlink( $tmp ); // phpcs:ignore
				return $html;
			}
		}
		$link = '<link rel="stylesheet" id="hero-page-css" href="' . esc_url( $up['baseurl'] . "/hero/$name" ) . "\">\n";
		$html = str_replace( array_column( $found, 0 ), '', $html );
		// Ahead of the theme's own files, so the theme still has the last word.
		$at = strpos( $html, "<link rel='stylesheet' id='hero-notice-css'" ) ?: stripos( $html, '</head>' );
		return false === $at ? $html : substr_replace( $html, $link, $at, 0 );
	} );
}, 1 );

/**
 * During the pause the web server answers these app pages with its own "paused" page, so nothing should send people there.
 * Runs on every block, so it also covers links typed into a page. They come back by themselves when the pause is switched off.
 */
add_filter( 'render_block', function ( $html ) {
	if ( ! str_contains( $html, 'href="/' ) || ! hero_option( 'paused' ) ) {
		return $html;
	}
	$closed = implode( '|', array_map( fn( $p ) => preg_quote( $p, '#' ), hero_facts()['closed'] ) );
	return preg_replace( '#<a\b[^>]*\bhref="(?:' . $closed . ')"[^>]*>(.*?)</a>#s', '<span aria-disabled="true">$1, paused</span>', $html ) ?? $html;
}, 9 );

/** On a test site the app isn't on the same address. HERO settings can point app links at the real one. */
add_filter( 'render_block', function ( $html ) {
	$base = hero_option( 'app' );
	if ( ! $base || ! str_contains( $html, 'href="/' ) ) {
		return $html;
	}
	return preg_replace_callback( '#href="(/[a-z][a-z/-]*)"#', fn( $m ) => isset( hero_pages()[ $m[1] ] ) ? $m[0] : 'href="' . esc_url( $base . $m[1] ) . '"', $html );
} );
