<?php
/** Appearance > HERO: the pause switch, the security notice, and the page switches (inc/setup.php). */
defined( 'ABSPATH' ) || exit;

const HERO_OPTION = 'hero_site';

function hero_defaults(): array {
	$f = hero_facts();
	return array(
		'paused'   => true,
		'headline' => $f['notice']['headline'],
		'message'  => $f['notice']['message'],
		'avoid'    => true,
		'app'      => '',
		'ga'       => 'G-2LFXMC315P',
	);
}

function hero_option( string $key ) {
	$saved = get_option( HERO_OPTION, array() );
	return ( is_array( $saved ) ? $saved : array() )[ $key ] ?? hero_defaults()[ $key ];
}

/** Pages WordPress serves are never "paused": they only explain things. */
function hero_is_paused( string $path ): bool {
	if ( ! hero_option( 'paused' ) || isset( hero_pages()[ $path ] ) ) {
		return false;
	}
	return in_array( $path, hero_facts()['paused'], true );
}

add_action( 'admin_init', function () {
	register_setting( 'hero', HERO_OPTION, array(
		'type'              => 'array',
		'sanitize_callback' => function ( $in ) {
			$in  = is_array( $in ) ? $in : array();
			$app = untrailingslashit( esc_url_raw( trim( (string) ( $in['app'] ?? '' ) ), array( 'https' ) ) );
			return array(
				'paused'   => ! empty( $in['paused'] ),
				'avoid'    => ! empty( $in['avoid'] ),
				'headline' => sanitize_text_field( $in['headline'] ?? '' ) ?: hero_defaults()['headline'],
				'message'  => sanitize_textarea_field( $in['message'] ?? '' ) ?: hero_defaults()['message'],
				'app'      => $app,
				'ga'       => preg_match( '/^G-[A-Z0-9]{4,20}$/', $ga = strtoupper( trim( (string) ( $in['ga'] ?? '' ) ) ) ) ? $ga : '',
			);
		},
	) );
} );

add_action( 'admin_menu', function () {
	add_theme_page( 'HERO site', 'HERO site', 'edit_theme_options', 'hero-site', 'hero_settings_screen' );
} );

function hero_settings_screen(): void {
	$name = fn( $k ) => esc_attr( HERO_OPTION . "[$k]" );
	?>
	<div class="wrap">
		<h1>HERO site</h1>
		<?php hero_setup_screen(); ?>
		<h2>Notices and settings</h2>
		<form method="post" action="options.php">
			<?php settings_fields( 'hero' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">Paused tools</th>
					<td>
						<label><input type="checkbox" name="<?php echo $name( 'paused' ); // phpcs:ignore ?>" value="1" <?php checked( hero_option( 'paused' ) ); ?>> Show the pause notice</label>
						<p class="description">Shows the orange notice on every page and marks paused tools. It doesn’t pause the app itself. Those switches are in the app, so change both together.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="hero-headline">Notice</label></th>
					<td><input id="hero-headline" type="text" class="large-text" name="<?php echo $name( 'headline' ); // phpcs:ignore ?>" value="<?php echo esc_attr( hero_option( 'headline' ) ); ?>"></td>
				</tr>
				<tr>
					<th scope="row"><label for="hero-message">Details</label></th>
					<td><textarea id="hero-message" class="large-text" rows="5" name="<?php echo $name( 'message' ); // phpcs:ignore ?>"><?php echo esc_textarea( hero_option( 'message' ) ); ?></textarea></td>
				</tr>
				<tr>
					<th scope="row">Do-not-send list</th>
					<td><label><input type="checkbox" name="<?php echo $name( 'avoid' ); // phpcs:ignore ?>" value="1" <?php checked( hero_option( 'avoid' ) ); ?>> Show the red notice with the addresses nobody should send to</label></td>
				</tr>
				<tr>
					<th scope="row"><label for="hero-app">App address</label></th>
					<td>
						<input id="hero-app" type="url" class="regular-text" placeholder="https://herobase.io" name="<?php echo $name( 'app' ); // phpcs:ignore ?>" value="<?php echo esc_attr( hero_option( 'app' ) ); ?>">
						<p class="description">Leave empty on herobase.io. On a test site, put https://herobase.io here so app links still work.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="hero-ga">Google Analytics ID</label></th>
					<td>
						<input id="hero-ga" type="text" class="regular-text" name="<?php echo $name( 'ga' ); // phpcs:ignore ?>" value="<?php echo esc_attr( hero_option( 'ga' ) ); ?>">
						<p class="description">The same ID the old pages use. Visits only count if the site’s security header in Cloudflare allows Google. Clear this to leave the tag out.</p>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Save settings' ); ?>
		</form>
	</div>
	<?php
}
