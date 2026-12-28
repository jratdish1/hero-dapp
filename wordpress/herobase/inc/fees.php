<?php
/**
 * HERO's own trading fee, read from the token contracts so the page is right even after the owner changes it.
 *
 * The answer is kept for 15 minutes. If a network doesn't reply, the last good answer stays up with its date.
 * Before the first reply, the page shows the values read by hand on December 26, 2026 (Pacific).
 */
defined( 'ABSPATH' ) || exit;

const HERO_FEES = 'hero_fees';

function hero_fee_sources(): array {
	$at = array_column( hero_facts()['contracts'], 2 );
	return array(
		'PulseChain' => array(
			'rpc'   => 'https://rpc.pulsechain.com',
			'token' => $at[0],
			'pools' => array( 'PulseX, HERO / PLS' => '0x34948E125033a697332202964DE96Af85beCd78F' ),
			'split' => array( 'donate' => '0x3d082266', 'hero' => '0x289dcbba', 'vets' => '0xcc34fe2f', 'burn' => '0x8b143b27' ),
			'seen'  => array( 'first' => 200, 'last' => 200, 'days' => 90, 'split' => array( 'donate' => 5000, 'hero' => 2000, 'vets' => 2000, 'burn' => 1000 ), 'pools' => array( 'PulseX, HERO / PLS' => 200 ), 'at' => 1798357214 ),
		),
		'Base'       => array(
			'rpc'   => 'https://mainnet.base.org',
			'token' => $at[1],
			'pools' => array( 'Uniswap, HERO / ETH' => '0x3Bb159de8604ab7E0148EDC24F2A568c430476CF', 'Aerodrome, HERO / ETH' => '0xb813599dd596C179C8888C8A4Bd3FEC8308D1E20' ),
			'split' => array( 'donate' => '0x3d082266', 'hero' => '0x289dcbba', 'burn' => '0x8b143b27' ),
			'seen'  => array( 'first' => 1200, 'last' => 600, 'days' => 90, 'split' => array( 'donate' => 5000, 'hero' => 4000, 'burn' => 1000 ), 'pools' => array( 'Uniswap, HERO / ETH' => 600, 'Aerodrome, HERO / ETH' => 0 ), 'at' => 1798356742 ),
		),
	);
}

/** Asks one contract several questions at once. Any missing or odd answer fails the whole read, so a page never mixes old and new. */
function hero_fee_read( array $src ): ?array {
	$pad  = fn( $a ) => str_pad( strtolower( substr( $a, 2 ) ), 64, '0', STR_PAD_LEFT );
	$asks = array( 'first' => '0xd073a01f', 'last' => '0x23b2d780', 'secs' => '0x2172ab21' );
	foreach ( $src['split'] as $k => $sel ) {
		$asks[ "split:$k" ] = $sel;
	}
	foreach ( $src['pools'] as $k => $pool ) {
		$asks[ "listed:$k" ] = '0xe5e31b13' . $pad( $pool );
		$asks[ "exempt:$k" ] = '0x3f4218e0' . $pad( $pool );
		$asks[ "rate:$k" ]   = '0x8c232838' . $pad( $pool );
	}
	$keys = array_keys( $asks );
	$body = array();
	foreach ( $keys as $id => $k ) {
		$body[] = array( 'jsonrpc' => '2.0', 'id' => $id, 'method' => 'eth_call', 'params' => array( array( 'to' => $src['token'], 'data' => $asks[ $k ] ), 'latest' ) );
	}
	$r    = wp_safe_remote_post( $src['rpc'], array( 'timeout' => 3, 'headers' => array( 'Content-Type' => 'application/json' ), 'body' => wp_json_encode( $body ) ) );
	$rows = 200 === wp_remote_retrieve_response_code( $r ) ? json_decode( wp_remote_retrieve_body( $r ), true ) : null;
	$got  = array();
	foreach ( is_array( $rows ) ? $rows : array() as $row ) {
		if ( is_int( $row['id'] ?? null ) && is_string( $row['result'] ?? null ) && isset( $keys[ $row['id'] ] ) && preg_match( '/^0x0*([0-9a-f]{0,12})$/i', $row['result'], $m ) && 66 === strlen( $row['result'] ) ) {
			$got[ $keys[ $row['id'] ] ] = (int) hexdec( $m[1] ?: '0' );
		}
	}
	if ( count( $got ) !== count( $asks ) ) {
		return null;
	}
	$out = array( 'first' => $got['first'], 'last' => $got['last'], 'days' => (int) round( $got['secs'] / DAY_IN_SECONDS ), 'split' => array(), 'pools' => array(), 'at' => time() );
	foreach ( $src['split'] as $k => $x ) {
		$out['split'][ $k ] = $got[ "split:$k" ];
	}
	foreach ( $src['pools'] as $k => $x ) {
		$out['pools'][ $k ] = $got[ "listed:$k" ] && ! $got[ "exempt:$k" ] ? $got[ "rate:$k" ] : 0;
	}
	return max( $out['first'], $out['last'], ...array_values( $out['pools'] ) ) <= 10000 && array_sum( $out['split'] ) <= 10000 ? $out : null;
}

function hero_fees(): array {
	$saved = get_option( HERO_FEES, array() );
	$saved = is_array( $saved ) ? $saved : array();
	$src   = hero_fee_sources();
	if ( ! get_transient( HERO_FEES ) ) {
		// Set first, so a slow network holds up one visitor and not all of them.
		set_transient( HERO_FEES, 1, 15 * MINUTE_IN_SECONDS );
		foreach ( $src as $net => $s ) {
			$new = hero_fee_read( $s );
			if ( $new ) {
				$saved[ $net ] = $new;
			}
		}
		update_option( HERO_FEES, $saved, false );
	}
	return array_map( fn( $net ) => $saved[ $net ] ?? $src[ $net ]['seen'], array_combine( array_keys( $src ), array_keys( $src ) ) );
}

function hero_pct( int $bps ): string {
	return $bps ? rtrim( rtrim( number_format( $bps / 100, 2 ), '0' ), '.' ) . '%' : 'None';
}

function hero_block_fees(): string {
	$parts = array(
		'donate' => array( 'Donation wallet', '#c9942b' ),
		'hero'   => array( 'HERO’s own pool', '#17716c' ),
		'vets'   => array( 'The VETS pool', '#a3a9b4' ),
		'burn'   => array( 'Buys HERO and burns it', '#7d441a' ),
	);
	$rows = $ribbons = $dates = '';
	foreach ( hero_fees() as $net => $f ) {
		foreach ( $f['pools'] as $dex => $rate ) {
			$sell  = $f['first'] === $f['last'] ? hero_pct( $f['last'] ) : hero_pct( $f['first'] ) . ' at first, falling to ' . hero_pct( $f['last'] ) . " over {$f['days']} days";
			$rows .= sprintf( '<tr><th scope="row">%s</th><td data-is="Network">%s</td><td data-is="Buy">%s</td><td data-is="Sell">%s</td></tr>', esc_html( $dex ), esc_html( $net ), esc_html( hero_pct( $rate ) ), esc_html( $rate ? $sell : 'None' ) );
		}
		$weave = $keys = '';
		foreach ( array_filter( $f['split'] ) as $k => $bps ) {
			$weave .= sprintf( '<i style="flex:%d 0 0;background:%s"></i>', $bps, esc_attr( $parts[ $k ][1] ) );
			$keys  .= sprintf( '<li style="--c:%s"><b>%s</b> %s</li>', esc_attr( $parts[ $k ][1] ), esc_html( hero_pct( $bps ) ), esc_html( $parts[ $k ][0] ) );
		}
		$ribbons .= sprintf( '<div><h3>On %s</h3><div class="bar" aria-hidden="true">%s</div><ul>%s</ul></div>', esc_html( $net ), $weave, $keys );
		$dates   .= ( $dates ? '. ' : '' ) . "$net read " . wp_date( 'F j, Y \a\t g:i A T', $f['at'], new DateTimeZone( 'America/Los_Angeles' ) );
	}
	return hero_section( 'fees', sprintf(
		'<div class="wrap"><div class="split"><h2>What a trade costs</h2><p>HERO charges its own fee when you buy or sell in these pools, on top of the exchange’s fee. Sending HERO from one wallet to another is free.</p></div>'
		. '<div class="scroll"><table><thead><tr><th scope="col">Pool</th><th scope="col">Network</th><th scope="col">Buy</th><th scope="col">Sell</th></tr></thead><tbody>%s</tbody></table></div>'
		. '<p class="fine">Where a sell fee falls over time, the clock starts the first time a wallet receives HERO, and buying more doesn’t restart it.</p>'
		. '<h2 class="go">Where the fee goes</h2><div class="goes">%s</div><p class="fine">%s.</p></div>',
		$rows, $ribbons, esc_html( $dates )
	) );
}
