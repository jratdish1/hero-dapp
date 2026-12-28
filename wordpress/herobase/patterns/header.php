<?php
/**
 * Title: HERO header
 * Slug: herobase/header
 * Categories: header
 * Block Types: core/template-part/header
 * Inserter: no
 */
defined( 'ABSPATH' ) || exit;

$hero_nav = '';
foreach ( array( 'Start here' => '/start', 'Boot Camp' => '/bootcamp', 'Tokenomics' => '/tokenomics', 'Ecosystem' => '/ecosystem', 'Votes' => '/dao', 'Community' => '/community-hub', 'Media' => '/media' ) as $hero_label => $hero_path ) {
	$hero_nav .= m_block( 'navigation-link', array( 'label' => $hero_label, 'url' => $hero_path, 'kind' => 'custom', 'isTopLevelLink' => true ) );
}
$hero_brand = '<p class="hero-brand"><a href="/"><img src="' . esc_url( get_theme_file_uri( 'assets/img/mark.webp' ) ) . '" alt="" width="38" height="38">HERO</a></p>';
$hero_bar   = m_block( 'paragraph', array( 'className' => 'hero-brand' ), $hero_brand )
	. m_block( 'navigation', array( 'overlayMenu' => 'never', 'className' => 'hero-menu' ), rtrim( $hero_nav ) )
	. m_block( 'hero/mode' )
	. m_buttons( array( array( 'Open the app', '/dashboard' ) ) );
echo m_block( 'hero/notices' ) . m_block( 'group', array( 'className' => 'hero-bar', 'layout' => array( 'type' => 'default' ) ), '<div class="wp-block-group hero-bar">' . rtrim( $hero_bar ) . '</div>' ); // phpcs:ignore
