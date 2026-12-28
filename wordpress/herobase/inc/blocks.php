<?php
/** The interactive pieces, as blocks. They render on the server, so pages work and read well without JavaScript. */
defined( 'ABSPATH' ) || exit;

const HERO_RIBBON = 'g3 k1 t1';

/** "g3 w1 k2" becomes a mirrored ribbon, the way real ribbons are woven. */
function hero_weave( string $stripes ): string {
	$colors = array( 'g' => '#c9942b', 't' => '#17716c', 's' => '#a3a9b4', 'z' => '#7d441a', 'k' => '#24272f', 'r' => '#8c2f24', 'b' => '#2c4a86' );
	preg_match_all( '/([a-z])(\d{1,2})/', strtolower( $stripes ), $m, PREG_SET_ORDER );
	$half = array_values( array_filter( array_map( fn( $x ) => isset( $colors[ $x[1] ] ) && $x[2] > 0 ? array( $colors[ $x[1] ], (int) $x[2] ) : null, $m ) ) );
	if ( ! $half ) {
		return hero_weave( HERO_RIBBON );
	}
	$all = array_merge( $half, array_reverse( array_slice( $half, 0, -1 ) ) );
	$sum = array_sum( array_column( $all, 1 ) );
	$at  = 0;
	$out = array();
	foreach ( $all as [ $color, $w ] ) {
		$out[] = sprintf( '%s %.3F%% %.3F%%', $color, $at / $sum * 100, ( $at + $w ) / $sum * 100 );
		$at   += $w;
	}
	return 'linear-gradient(90deg,' . implode( ',', $out ) . ')';
}

function hero_icon( string $name ): string {
	static $icons = null;
	$icons ??= json_decode( (string) file_get_contents( __DIR__ . '/icons.json' ), true );
	return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ( $icons[ $name ] ?? $icons['award'] ) . '</svg>';
}

function hero_explorer( string $chain, string $address ): string {
	return ( 'Base' === $chain ? 'https://basescan.org' : 'https://scan.pulsechain.com' ) . '/address/' . $address;
}

/** A link into the app, or a plain note when that tool is paused. */
function hero_app_link( string $path, string $label, string $class = 'btn' ): string {
	return hero_is_paused( $path )
		? '<p class="hold">Paused while contract keys are rotated</p>'
		: sprintf( '<a class="%s" href="%s">%s</a>', esc_attr( $class ), esc_url( $path ), esc_html( $label ) );
}

function hero_copy( string $text, string $what ): string {
	return sprintf( '<button type="button" class="copy" data-copy="%s" aria-label="Copy %s address">Copy</button>', esc_attr( $text ), esc_attr( $what ) );
}

/** Wrapper attributes, plus .hb so the shared landing styles apply. */
function hero_wrap( string $class, array $extra = array() ): string {
	return get_block_wrapper_attributes( array( 'class' => trim( "hb $class" ) ) + $extra );
}

/** A full section. The shared landing styles expect the section inside .hb, the way it is in the app. */
function hero_section( string $class, string $inner ): string {
	return sprintf( '<div %1$s><section class="%2$s" id="%2$s">%3$s</section></div>', hero_wrap( '' ), $class, $inner );
}

function hero_block_notices(): string {
	$out = '';
	if ( hero_option( 'avoid' ) ) {
		$a    = hero_facts()['avoid'];
		$rows = implode( '', array_map( fn( $e ) => sprintf( '<li><code>%s</code>%s (%s)</li>', esc_html( $e['display'] ), esc_html( $e['label'] ), esc_html( $e['chain'] ) ), $a['list'] ) );
		$out .= sprintf(
			'<div class="mc-alert" role="region" aria-label="Security notice"><div><div><p><strong>%s:</strong> %s</p><details><summary>See the %d addresses</summary><ul>%s</ul><p>%s</p></details></div></div></div>',
			esc_html( $a['title'] ), esc_html( $a['text'] ), count( $a['list'] ), $rows, esc_html( $a['note'] )
		);
	}
	if ( hero_option( 'paused' ) ) {
		$out .= sprintf(
			'<div class="mc-notice" role="status"><details><summary><strong>%s</strong> <u>What you can still do</u></summary><p>%s</p></details></div>',
			esc_html( hero_option( 'headline' ) ), esc_html( hero_option( 'message' ) )
		);
	}
	return $out;
}

function hero_block_page_head( array $a, string $inner ): string {
	return sprintf(
		'<section %s><div class="wrap"><div class="ph-text">%s</div><div class="medal" aria-hidden="true"><i style="background:%s"></i><b></b><span>%s</span></div></div></section>',
		hero_wrap( 'page-head' ), $inner, esc_attr( hero_weave( $a['ribbon'] ) ), hero_icon( $a['icon'] )
	);
}

function hero_block_coin( array $a, string $inner ): string {
	$f      = hero_facts();
	$tokens = '';
	foreach ( $f['tokens'] as $name => $t ) {
		$rows    = implode( '', array_map( fn( $r ) => sprintf( '<div class="addr"><b>%s</b><code>%s</code>%s</div>', esc_html( $r[0] ), esc_html( $r[1] ), hero_copy( $r[1], "$name {$r[0]}" ) ), $t['at'] ) );
		$tokens .= sprintf( '<div class="token" data-side="%1$s"%2$s><h2>%1$s</h2><p>%3$s</p>%4$s</div>', esc_attr( $name ), 'HERO' === $name ? '' : ' hidden', esc_html( $t['say'] ), $rows );
	}
	$ribbon = implode( '', array_map( fn( $p ) => sprintf( '<i style="flex:%d 0 0;background:%s"></i>', $p['amount'], esc_attr( $p['color'] ) ), $f['supply']['parts'] ) );
	return hero_section( 'hero', sprintf(
		'<canvas class="sparks" aria-hidden="true"></canvas><div class="front"><div class="pitch">%s</div><div class="stage"><div class="rings" aria-hidden="true"></div><div class="ribbon" aria-hidden="true">%s</div>'
		. '<div class="coin" data-face="%s"><img src="%s" width="720" height="720" fetchpriority="high" draggable="false" alt="The HERO coin: a soldier running forward over a black star, with green, blue, red and orange behind him"></div>'
		. '<button type="button" class="flip" hidden>Flip to VETS</button></div><div class="tokens" aria-live="polite">%s</div></div>',
		$inner, $ribbon,
		esc_url( get_theme_file_uri( 'assets/img/hero-face.webp' ) ), esc_url( get_theme_file_uri( 'assets/img/coin.webp' ) ), $tokens
	) );
}

function hero_block_supply( array $a ): string {
	$s    = hero_facts()['supply'];
	$id   = wp_unique_id( 'supply-' );
	$tabs = $panels = $strip = '';
	foreach ( $s['parts'] as $n => $p ) {
		$top     = max( array_column( $p['rows'], 1 ) );
		$tabs   .= sprintf(
			'<button type="button" role="tab" id="%1$s-t%2$d" aria-controls="%1$s-p%2$d" aria-selected="%3$s"%4$s style="--c:%5$s"><b>%6$sM</b><span>%7$s</span></button>',
			$id, $n, $n ? 'false' : 'true', $n ? ' tabindex="-1"' : '', esc_attr( $p['color'] ), number_format( $p['amount'] / 1e6, 1 ), esc_html( $p['label'] )
		);
		$rows    = implode( '', array_map( fn( $r ) => sprintf(
			'<li><a href="%s" target="_blank" rel="noopener noreferrer" title="%s">%s</a><i style="width:%.2F%%"></i><b>%s</b></li>',
			esc_url( hero_explorer( 'PulseChain', $r[2] ) ), esc_attr( $r[2] ), esc_html( $r[0] ), $r[1] / $top * 100, number_format( $r[1] )
		), $p['rows'] ) );
		$panels .= sprintf(
			'<div class="ledger" id="%1$s-p%2$d" role="tabpanel" tabindex="0" aria-labelledby="%1$s-t%2$d" style="--c:%3$s"%4$s><div><h3>%5$s HERO</h3><p>%6$s</p></div><ul>%7$s</ul></div>',
			$id, $n, esc_attr( $p['color'] ), $n ? ' hidden' : '', number_format( $p['amount'] ), esc_html( $p['say'] ), $rows
		);
		$strip  .= sprintf( '<i style="flex:%d 0 0;background:%s"></i>', $p['amount'], esc_attr( $p['color'] ) );
	}
	return hero_section( 'supply', sprintf(
		'<div class="wrap flowgrid"><svg class="flow" aria-hidden="true"></svg><div class="strip" aria-hidden="true">%s</div><div class="say"><h2>%s</h2><p>%s</p></div><div class="buckets" role="tablist" aria-label="Where HERO sits">%s</div>%s<p class="fine">%s</p></div>',
		$strip, esc_html( $a['heading'] ), esc_html( $a['text'] ), $tabs, $panels, esc_html( $s['taken'] )
	) );
}

function hero_tool_url( array $t ): string {
	return $t['url'] ?? $t['path'] ?? '/dashboard';
}

function hero_block_toolkit( array $a ): string {
	$tools = hero_facts()['tools'];
	$first = 0;
	foreach ( $tools as $n => $t ) {
		if ( '/dashboard' === ( $t['path'] ?? '' ) && hero_option( 'paused' ) ) {
			$first = $n;
		}
	}
	$briefs = $rack = '';
	foreach ( $tools as $n => $t ) {
		$off     = hero_is_paused( $t['path'] ?? '' );
		$briefs .= sprintf(
			'<div class="brief"%s><i style="background:%s"></i><h3>%s</h3><p class="lede">%s</p>%s</div>',
			$n === $first ? '' : ' hidden', esc_attr( $t['weave'] ), esc_html( $t['name'] ), esc_html( $t['say'] ), hero_app_link( hero_tool_url( $t ), "Open {$t['name']}" )
		);
		$rack   .= sprintf( '<button type="button" aria-pressed="%s"%s><i style="background:%s"></i><span>%s</span></button>', $n === $first ? 'true' : 'false', $off ? ' class="off"' : '', esc_attr( $t['weave'] ), esc_html( $t['name'] ) );
	}
	return hero_section( 'toolkit', sprintf( '<div class="wrap"><h2>%s</h2><div class="kit"><div class="briefs" aria-live="polite">%s</div><div class="rack">%s</div></div></div>', esc_html( $a['heading'] ), $briefs, $rack ) );
}

/** The same tools as a plain list, for pages that need to be scanned. */
function hero_block_tool_list(): string {
	$rows = '';
	foreach ( hero_facts()['tools'] as $t ) {
		$rows .= sprintf(
			'<li><i style="background:%s" aria-hidden="true"></i><div><h3>%s</h3><p>%s</p></div>%s</li>',
			esc_attr( $t['weave'] ), esc_html( $t['name'] ), esc_html( $t['say'] ), hero_is_paused( $t['path'] ?? '' ) ? '<span class="hold">Paused</span>' : sprintf( '<a class="link" href="%s">Open<span class="screen-reader-text"> %s</span></a>', esc_url( hero_tool_url( $t ) ), esc_html( $t['name'] ) )
		);
	}
	return sprintf( '<ul %s>%s</ul>', hero_wrap( 'tool-list' ), $rows );
}

function hero_block_ranks( array $a ): string {
	$f    = hero_facts();
	$id   = wp_unique_id( 'held-' );
	$rows = '';
	foreach ( $f['ranks'] as $n => $r ) {
		$badge = implode( '', array_map( fn( $p ) => sprintf( '<path d="%s"%s/>', esc_attr( $p['d'] ), isset( $p['t'] ) ? ' transform="' . esc_attr( $p['t'] ) . '"' : '' ), $f['badges'][ $r['name'] ] ) );
		$rows .= sprintf(
			'<li><button type="button" aria-pressed="false" data-need="%d" data-name="%s" data-grade="%s" style="--h:%dpx">%s<b>%s</b><span>%s</span><span>%s HERO</span></button></li>',
			$r['need'], esc_attr( $r['name'] ), esc_attr( $r['grade'] ), 196 + $n * 22,
			$badge ? '<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">' . $badge . '</svg>' : '<em>Slick sleeve</em>', esc_html( $r['name'] ), esc_html( $r['grade'] ), number_format( $r['need'] )
		);
	}
	return hero_section( 'ranks', sprintf(
		'<div class="wrap"><div class="split"><div><h2>%1$s</h2><p>%2$s</p></div><div class="finder"><label for="%3$s">How much HERO do you hold?</label><input id="%3$s" inputmode="numeric" autocomplete="off" value="60,000"><output for="%3$s"></output></div></div><ol class="ladder">%4$s</ol></div>',
		esc_html( $a['heading'] ), esc_html( $a['text'] ), $id, $rows
	) );
}

function hero_block_contracts(): string {
	$f    = hero_facts();
	$rows = implode( '', array_map( fn( $c ) => sprintf(
		'<li><b>%1$s</b><span>%2$s</span><code>%3$s</code><a class="link" href="%4$s" target="_blank" rel="noopener noreferrer" aria-label="View %1$s on %2$s">View</a>%5$s</li>',
		esc_html( $c[0] ), esc_html( $c[1] ), esc_html( $c[2] ), esc_url( hero_explorer( $c[1], $c[2] ) ), hero_copy( $c[2], "{$c[0]} {$c[1]}" )
	), $f['contracts'] ) );
	return sprintf(
		'<div %s><ul class="contracts">%s</ul><p class="proof"><a class="link" href="%s">SpyWolf token audit, November 2025</a><a class="link" href="%s">SpyWolf KYC certificate</a><a class="link" href="https://github.com/jratdish1/hero-dapp">Source code on GitHub</a><a class="link" href="https://docs.vicfoundation.com/">Whitepaper</a></p></div>',
		hero_wrap( 'contract-list' ), $rows, esc_url( $f['proof']['audit'] ), esc_url( $f['proof']['kyc'] )
	);
}

function hero_block_app_button( array $a ): string {
	$path = '/' . ltrim( $a['path'], '/' );
	$link = hero_app_link( $path, $a['label'] );
	return sprintf( '<div %s>%s</div>', hero_wrap( 'app-button' ), hero_is_paused( $path ) ? sprintf( '<span class="btn off">%s</span>%s', esc_html( $a['label'] ), $link ) : $link );
}

/** The loop HERO is built around. Drawn as one ribbon that comes back to where it started. */
function hero_block_flywheel(): string {
	$stops = array(
		array( 'Pool', 'HERO goes into a trading pool with a partner token.' ),
		array( 'Farm', 'The pool share is staked at a partner farm.' ),
		array( 'Stake', 'Farm rewards are staked by themselves.' ),
		array( 'DAI', 'That stake pays out in DAI.' ),
		array( 'Buy', 'DAI buys HERO, for holders or the treasury.' ),
	);
	$dots = $list = '';
	foreach ( $stops as $n => [ $name, $say ] ) {
		$t     = -M_PI / 2 + $n * 2 * M_PI / 5;
		$x     = 250 + 172 * cos( $t );
		$y     = 250 + 172 * sin( $t );
		$dots .= sprintf( '<circle cx="%1$.1F" cy="%2$.1F" r="50" class="stop" stroke-width="3"/><text x="%1$.1F" y="%3$.1F" text-anchor="middle">%4$s</text>', $x, $y, $y + 9, esc_html( $name ) );
		// An arrowhead halfway to the next stop shows which way the loop runs.
		$h     = $t + M_PI / 5;
		$dots .= sprintf( '<path d="M-8-13L10 0L-8 13" transform="translate(%.1F %.1F) rotate(%.1F)" fill="none" stroke="#0b0b0d" stroke-width="7"/>', 250 + 172 * cos( $h ), 250 + 172 * sin( $h ), rad2deg( $h ) + 90 );
		$list .= sprintf( '<li><b>%s</b> %s</li>', esc_html( $name ), esc_html( $say ) );
	}
	return sprintf(
		'<div %s><svg viewBox="0 0 500 500" aria-hidden="true"><circle cx="250" cy="250" r="172" fill="none" stroke="#c9942b" stroke-width="30"/><circle cx="250" cy="250" r="172" fill="none" stroke="#17716c" stroke-width="10"/><g>%s</g></svg><ol>%s</ol></div>',
		hero_wrap( 'flywheel' ), $dots, $list
	);
}

/** The same list as LANGS in assets/js/site.js. */
const HERO_LANGS = array( 'en' => 'English', 'es' => 'Español', 'fr' => 'Français', 'de' => 'Deutsch', 'pt' => 'Português' );

/** Day/night switch and language picker. assets/js/site.js does the work. Hidden without it. */
function hero_block_mode(): string {
	$icon = fn( $name ) => str_replace( '<svg ', "<svg class=\"$name\" ", hero_icon( $name ) );
	$langs = '';
	foreach ( HERO_LANGS as $code => $name ) {
		$langs .= sprintf( '<option value="%1$s" lang="%1$s">%2$s</option>', $code, $name );
	}
	return sprintf(
		'<div %s><label class="site-lang" translate="no">%s<span class="screen-reader-text">Language</span><select data-site-lang autocomplete="off">%s</select></label><button type="button" class="site-mode" data-site-mode aria-label="Day mode" aria-pressed="false">%s</button></div>',
		hero_wrap( 'hero-mode' ), hero_icon( 'languages' ), $langs, $icon( 'sun' ) . $icon( 'moon' )
	);
}

function hero_block_filter( array $a, string $inner ): string {
	$id = wp_unique_id( 'filter-' );
	return sprintf( '<div %1$s><div class="find" hidden><label for="%2$s">%3$s</label><input id="%2$s" type="search" autocomplete="off"><p role="status"></p></div>%4$s</div>', hero_wrap( 'filterable' ), $id, esc_html( $a['label'] ), $inner );
}

/** @return array<string,array{0:string,1:string,2:array,3:bool}> title, icon, settings, holds other blocks */
function hero_blocks(): array {
	$text   = fn( $d ) => array( 'type' => 'string', 'default' => $d );
	$full   = array( 'align' => array( 'type' => 'string', 'default' => 'full' ) );
	return array(
		'notices'   => array( 'Safety notices', 'warning', array(), false ),
		'page-head' => array( 'Page title with medal', 'awards', $full + array( 'ribbon' => $text( HERO_RIBBON ), 'icon' => $text( 'award' ) ), true ),
		'coin'      => array( 'Challenge coin', 'star-filled', $full, true ),
		'supply'    => array( 'HERO supply ribbon', 'chart-area', $full + array( 'heading' => $text( 'That ribbon is the supply' ), 'text' => $text( 'Every stripe is drawn to scale. Follow it down to see where all 100 million PulseChain HERO sit.' ) ), false ),
		'fees'      => array( 'HERO trading fees', 'money-alt', $full, false ),
		'toolkit'   => array( 'Tool ribbons', 'screenoptions', $full + array( 'heading' => $text( 'Pick a ribbon, get a tool' ) ), false ),
		'tool-list' => array( 'Tool list', 'list-view', array(), false ),
		'ranks'     => array( 'Rank finder', 'chart-bar', $full + array( 'heading' => $text( 'What’s your rank?' ), 'text' => $text( 'HERO Cards carry a military rank based on how much HERO your wallet holds. The collection tops out at 1,500 cards, with 555 artworks finished so far: troops from more than 50 nations, first responders and warriors from history. Minting is paused for now.' ) ), false ),
		'contracts' => array( 'Token contracts', 'shield', array(), false ),
		'app-button' => array( 'App button', 'button', array( 'path' => $text( '/dashboard' ), 'label' => $text( 'Open the dashboard' ) ), false ),
		'mode'      => array( 'Day/night and language', 'translation', array(), false ),
		'flywheel'  => array( 'HERO loop', 'update', array(), false ),
		'filter'    => array( 'Searchable list', 'search', array( 'label' => $text( 'Find a project' ) ), true ),
	);
}

/** What the block editor needs to know. */
function hero_block_defs(): array {
	$out = array();
	foreach ( hero_blocks() as $name => [ $title, $icon, $attributes, $inner ] ) {
		$out[ "hero/$name" ] = array(
			'apiVersion' => 3, 'title' => $title, 'category' => 'theme', 'icon' => $icon, 'attributes' => (object) $attributes,
			'supports' => array( 'html' => false, 'align' => isset( $attributes['align'] ) ? array( 'full' ) : false, 'reusable' => false ),
		);
	}
	return $out;
}

add_action( 'init', function () {
	foreach ( hero_blocks() as $name => [ $title, $icon, $attributes, $inner ] ) {
		register_block_type( "hero/$name", array(
			'api_version'           => 3,
			'title'                 => $title,
			'category'              => 'theme',
			'icon'                  => $icon,
			'attributes'            => $attributes,
			'supports'              => array( 'html' => false, 'align' => isset( $attributes['align'] ) ? array( 'full' ) : false, 'reusable' => false ),
			'render_callback'       => 'hero_block_' . str_replace( '-', '_', $name ),
			'editor_script_handles' => array( 'hero-editor' ),
			'view_script_handles'   => array( 'hero-view' ),
		) );
	}
} );
