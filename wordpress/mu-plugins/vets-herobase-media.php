<?php
/**
 * Plugin Name: VETS HeroBase media page
 * Description: Puts the existing HERO ecosystem explainer into the served HTML of the legacy WordPress /media page.
 * Install: copy to vps2 /var/www/staging-wp/herobase/wp-content/mu-plugins/vets-herobase-media.php.
 * Rollback: move that file out of wp-content/mu-plugins. No database content is changed.
 *
 * Only /hero-explainer-edited.mp4 is added. On 2026-12-30 the other media files on
 * files.manuscdn.com were served as application/octet-stream, so they are not linked here.
 */
defined( 'ABSPATH' ) || exit;

function vets_herobase_media_has_video( $html, $url ) {
	$dom      = new DOMDocument();
	$previous = libxml_use_internal_errors( true );
	$dom->loadHTML( '<?xml encoding="utf-8" ?>' . $html, LIBXML_NONET );
	libxml_clear_errors();
	libxml_use_internal_errors( $previous );
	foreach ( $dom->getElementsByTagName( 'video' ) as $video ) {
		$sources = array( $video->getAttribute( 'src' ) );
		foreach ( $video->getElementsByTagName( 'source' ) as $source ) {
			$sources[] = $source->getAttribute( 'src' );
		}
		foreach ( $sources as $source ) {
			$source = trim( $source );
			$parts  = parse_url( $source );
			if ( ! is_array( $parts ) || ! isset( $parts['path'] ) || $parts['path'] !== $url ) {
				continue;
			}
			if ( ! isset( $parts['host'] ) && ! isset( $parts['scheme'] ) ) {
				return true;
			}
			if ( isset( $parts['host'] ) && in_array( strtolower( $parts['host'] ), array( 'herobase.io', 'www.herobase.io' ), true )
				&& ( ! isset( $parts['scheme'] ) || in_array( strtolower( $parts['scheme'] ), array( 'http', 'https' ), true ) ) ) {
				return true;
			}
		}
	}
	return false;
}

function vets_herobase_media_content( $html ) {
	if ( ! is_string( $html ) ) {
		return $html;
	}
	// Only extend the legacy snapshot. Editors' own content and the new theme are left alone.
	if ( false === strpos( $html, '<h1><span>Media</span> Hub</h1>' ) ) {
		return $html;
	}
	$url   = '/hero-explainer-edited.mp4';
	$media = '<div data-vets-media="1"><video controls playsinline preload="none" aria-label="HERO Ecosystem Explainer" '
		. 'style="display:block;width:100%;max-width:896px;height:auto"><source src="' . $url . '" type="video/mp4"></video>'
		. '<a href="' . $url . '">Watch: HERO Ecosystem Explainer</a></div>';

	if ( ! vets_herobase_media_has_video( $html, $url ) ) {
		$out = preg_replace_callback(
			'#<p>\s*Quick overview of the HERO ecosystem — Built for Veterans, by Veterans\s*</p>#u',
			static function ( $m ) use ( $media ) {
				return $m[0] . $media;
			},
			$html,
			1
		);
		if ( null !== $out ) {
			$html = $out;
		}
	}

	return str_replace(
		'<h3>No content yet</h3><p>Be the first to share something with the HERO community!</p>',
		'<h3>Community uploads</h3><p>Videos and songs are available above. This section is for content shared by the HERO community.</p>',
		$html
	);
}

function vets_herobase_media_is_page() {
	if ( is_admin() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || ! is_singular( 'page' ) ) {
		return false;
	}
	$id   = get_queried_object_id();
	$post = get_post( $id );
	$host = wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	return $post
		&& 'media' === $post->post_name
		&& in_array( $host, array( 'herobase.io', 'www.herobase.io' ), true )
		&& 'spa' === get_post_meta( $id, '_vets_canvas_mode', true );
}

add_filter(
	'the_content',
	function ( $content ) {
		if ( ! vets_herobase_media_is_page() ) {
			return $content;
		}
		global $post;
		if ( $post && (int) $post->ID === (int) get_queried_object_id() ) {
			return vets_herobase_media_content( $content );
		}
		return $content;
	},
	20
);
