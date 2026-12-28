<?php
/**
 * Plugin Name: VETS HeroBase OG image (Wave 1C t330u)
 * Description: Staged Sat 12/26/2026 for owner VETS GO t330u. The live herobase.io homepage (WordPress, Yoast) emits
 *   og:image = the 358x359 KYC certificate badge (featured image, attachment 4). This replaces ONLY the social preview image
 *   on the front page with the HERO brand banner (hero-banner-un.webp, 1920x815, already live at HTTP 200).
 *   No visible copy, layout, DNS, or tracking change. Not installed by this PR; install needs owner deploy GO.
 * Rollback: delete wp-content/mu-plugins/vets-herobase-og-image.php.
 */
defined( 'ABSPATH' ) || exit;

function vets_herobase_og_image_url() {
	return 'https://herobase.io/hero-banner-un.webp';
}
function vets_herobase_og_is_front() {
	return ! is_admin() && ( is_front_page() || is_home() );
}
add_filter( 'wpseo_opengraph_image', function ( $img ) {
	return vets_herobase_og_is_front() ? vets_herobase_og_image_url() : $img;
}, 20 );
add_filter( 'wpseo_twitter_image', function ( $img ) {
	return vets_herobase_og_is_front() ? vets_herobase_og_image_url() : $img;
}, 20 );
// Yoast prints width/height/type of the featured image; drop stale KYC-badge dimensions when we swap the image.
add_filter( 'wpseo_opengraph_image_width', function ( $w ) { return vets_herobase_og_is_front() ? 1920 : $w; }, 20 );
add_filter( 'wpseo_opengraph_image_height', function ( $h ) { return vets_herobase_og_is_front() ? 815 : $h; }, 20 );
add_filter( 'wpseo_opengraph_image_type', function ( $t ) { return vets_herobase_og_is_front() ? 'image/webp' : $t; }, 20 );
