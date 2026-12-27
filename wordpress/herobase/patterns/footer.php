<?php
/**
 * Title: HERO footer
 * Slug: herobase/footer
 * Categories: footer
 * Block Types: core/template-part/footer
 * Inserter: no
 */
defined( 'ABSPATH' ) || exit;

$hero_cols = array();
foreach ( hero_facts()['footer'] as $hero_title => $hero_links ) {
	$hero_cols[] = array( 0, m_h( $hero_title, 3 ) . m_list( array_map( fn( $l ) => m_link( $l[0], $l[1] ), $hero_links ) ) );
}
$hero_foot = m_columns( $hero_cols, 'hero-foot' )
	. m_p( 'Nothing here is financial advice. Crypto prices swing hard and you can lose everything you put in. Never share your seed phrase with anyone, including us.' )
	. m_p( '© 2026 VIC Foundation, a 501(c)(3) nonprofit organization. ' )
	. m_p( 'Also here: ' . implode( ', ', array_map( fn( $l ) => m_link( $l[0], $l[1] ), array(
		array( 'Explainer', '/explainer' ),
		array( 'ABLE Bots', '/bots' ),
		array( 'Community Hub', '/community-hub' ),
		array( 'Giveaways', '/giveaways' ),
		array( 'Holder rewards', '/holder-rewards' ),
		array( 'HERO Wallet', 'https://wallet.herobase.io/' ),
		array( 'Beta disclaimer', '/beta-disclaimer' ),
		array( 'Disclaimer', '/disclaimer' ),
	) ) ) );
echo m_block( 'group', array( 'align' => 'full', 'className' => 'hero-footer', 'layout' => array( 'type' => 'constrained', 'contentSize' => '1240px' ) ), '<div class="wp-block-group alignfull hero-footer">' . rtrim( $hero_foot ) . '</div>' ); // phpcs:ignore
