<?php
/**
 * Switches pages to the new design, one at a time or all together, and back again.
 *
 * herobase.io pages are currently taken over by the vets-canvas plugin through "_vets_canvas_*" page fields,
 * so activating this theme changes none of them. Switching a page on saves its old text, title, search text
 * and those fields inside the page, then puts the new content in. Switching it off puts everything back.
 */
defined( 'ABSPATH' ) || exit;

const HERO_BACKUP = '_hero_backup';
const HERO_HOME   = 'hero_home_page'; // which page was switched on as the home page
const HERO_META   = array(
	'_vets_canvas_head', '_vets_canvas_mode', '_vets_canvas_lang', '_vets_canvas_bodyattr', '_vets_canvas_has_ld', '_wp_page_template',
	'_yoast_wpseo_title', '_yoast_wpseo_metadesc', '_yoast_wpseo_opengraph-title', '_yoast_wpseo_opengraph-description', '_yoast_wpseo_twitter-title', '_yoast_wpseo_twitter-description',
);

function hero_find_page( string $path ): ?WP_Post {
	if ( '/' === $path ) {
		// The one that was switched on comes first, so it can be put back even if the site has another home page by now.
		$id = (int) get_option( HERO_HOME );
		if ( ! $id || ! get_post_meta( $id, HERO_BACKUP, true ) || 'trash' === get_post_status( $id ) ) {
			$id = 'page' === get_option( 'show_on_front' ) ? (int) get_option( 'page_on_front' ) : 0;
		}
		$page = $id ? get_post( $id ) : null;
	} else {
		$page = get_page_by_path( trim( $path, '/' ) );
	}
	return $page && 'trash' !== $page->post_status ? $page : null;
}

/** 'missing' (no such page yet), 'old' (as it was before), 'on' (new design). */
function hero_page_state( string $path ): string {
	$page = hero_find_page( $path );
	return ! $page ? 'missing' : ( get_post_meta( $page->ID, HERO_BACKUP, true ) ? 'on' : 'old' );
}

/** Saves page text exactly as given. The normal clean-up filters would rewrite old page code on its way back in. */
function hero_save_post( array $post ) {
	$filtered = has_filter( 'content_save_pre', 'wp_filter_post_kses' );
	kses_remove_filters();
	$id = isset( $post['ID'] ) ? wp_update_post( wp_slash( $post ), true ) : wp_insert_post( wp_slash( $post ), true );
	if ( $filtered ) {
		kses_init_filters();
	}
	if ( ! is_wp_error( $id ) && get_post_field( 'post_content', $id, 'raw' ) !== $post['post_content'] ) {
		return new WP_Error( 'hero_changed', 'WordPress changed the text while saving it.' );
	}
	return $id;
}

/** @return true|WP_Error */
function hero_switch_on( string $path ) {
	$def  = hero_pages()[ $path ] ?? null;
	$page = hero_find_page( $path );
	if ( ! $def ) {
		return new WP_Error( 'hero_path', 'Unknown page.' );
	}
	if ( $page && get_post_meta( $page->ID, HERO_BACKUP, true ) ) {
		return true;
	}
	$new = array( 'post_content' => hero_page_content( $path ) );
	if ( $page ) {
		$backup = array( 'at' => time(), 'content' => base64_encode( $page->post_content ), 'title' => $page->post_title, 'status' => $page->post_status, 'meta' => array() );
		foreach ( HERO_META as $key ) {
			if ( metadata_exists( 'post', $page->ID, $key ) ) {
				$backup['meta'][ $key ] = base64_encode( maybe_serialize( get_post_meta( $page->ID, $key, true ) ) );
			}
		}
		// The backup goes in and is read back before anything else changes.
		update_post_meta( $page->ID, HERO_BACKUP, wp_slash( $backup ) );
		if ( get_post_meta( $page->ID, HERO_BACKUP, true ) !== $backup ) {
			delete_post_meta( $page->ID, HERO_BACKUP );
			return new WP_Error( 'hero_backup', 'The backup couldn’t be saved, so nothing was changed.' );
		}
		$id = $page->ID;
		foreach ( HERO_META as $key ) {
			delete_post_meta( $id, $key );
		}
	} else {
		$id = hero_save_post( $new + array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => $def['title'], 'post_name' => trim( $path, '/' ) ?: 'home' ) );
		if ( is_wp_error( $id ) ) {
			return $id;
		}
		$backup = array( 'at' => time(), 'created' => true );
		if ( '/' === $path ) {
			$backup['front'] = array( get_option( 'show_on_front' ), (int) get_option( 'page_on_front' ) );
		}
		update_post_meta( $id, HERO_BACKUP, $backup );
	}
	if ( '/' === $path ) {
		update_option( HERO_HOME, $id );
	}
	update_post_meta( $id, '_yoast_wpseo_title', $def['seo'] );
	update_post_meta( $id, '_yoast_wpseo_metadesc', $def['desc'] );
	$done = hero_save_post( $new + array( 'ID' => $id, 'post_title' => $def['title'], 'post_status' => 'publish' ) );
	if ( is_wp_error( $done ) ) {
		hero_switch_off( $path );
		return $done;
	}
	if ( '/' === $path && ! $page ) {
		update_option( 'show_on_front', 'page' );
		update_option( 'page_on_front', $id );
	}
	return true;
}

/** @return true|WP_Error */
function hero_switch_off( string $path ) {
	$page   = hero_find_page( $path );
	$backup = $page ? get_post_meta( $page->ID, HERO_BACKUP, true ) : null;
	if ( ! $backup ) {
		return true;
	}
	if ( ! empty( $backup['created'] ) ) {
		if ( isset( $backup['front'] ) ) {
			// Only if it's still the home page. Anything else is a newer choice, so it stays.
			if ( array( 'page', $page->ID ) === array( get_option( 'show_on_front' ), (int) get_option( 'page_on_front' ) ) ) {
				update_option( 'show_on_front', $backup['front'][0] );
				update_option( 'page_on_front', $backup['front'][1] );
			}
		}
		if ( ! wp_trash_post( $page->ID ) ) {
			return new WP_Error( 'hero_trash', 'The page couldn’t be moved to the trash.' ); // Still remembered, so it can be tried again.
		}
		if ( '/' === $path ) {
			delete_option( HERO_HOME );
		}
		return true;
	}
	foreach ( HERO_META as $key ) {
		if ( isset( $backup['meta'][ $key ] ) ) {
			update_post_meta( $page->ID, $key, wp_slash( maybe_unserialize( base64_decode( $backup['meta'][ $key ] ) ) ) );
		} else {
			delete_post_meta( $page->ID, $key );
		}
	}
	$done = hero_save_post( array( 'ID' => $page->ID, 'post_content' => base64_decode( $backup['content'] ), 'post_title' => $backup['title'], 'post_status' => $backup['status'] ) );
	if ( is_wp_error( $done ) ) {
		return $done; // The backup stays, so it can be tried again.
	}
	delete_post_meta( $page->ID, HERO_BACKUP );
	if ( '/' === $path ) {
		delete_option( HERO_HOME );
	}
	return true;
}

/** Shows an admin the new version of a page without changing it: /?hero_preview=/start */
add_action( 'init', function () {
	$path = isset( $_GET['hero_preview'] ) ? sanitize_text_field( wp_unslash( $_GET['hero_preview'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( ! isset( hero_pages()[ $path ] ) || ! current_user_can( 'edit_theme_options' ) ) {
		return;
	}
	nocache_headers();
	add_filter( 'get_post_metadata', fn( $v, $id, $key ) => is_string( $key ) && str_starts_with( $key, '_vets_canvas_' ) ? array( '' ) : $v, 99, 3 );
	add_filter( 'pre_get_posts', function ( $q ) use ( $path ) {
		if ( $q->is_main_query() ) {
			$page = hero_find_page( $path ) ?? hero_find_page( '/' );
			$q->set( 'page_id', $page ? $page->ID : 0 );
		}
	} );
	add_filter( 'redirect_canonical', '__return_false' );
	$swap = function ( $post ) use ( $path ) {
		static $id = null;
		if ( 'page' === $post->post_type && ( null === $id || $id === $post->ID ) ) {
			$id                 = $post->ID;
			$post->post_content = hero_page_content( $path );
			$post->post_title   = hero_pages()[ $path ]['title'];
		}
		return $post;
	};
	add_action( 'the_post', $swap );
	add_filter( 'the_posts', fn( $posts, $q ) => $q->is_main_query() ? array_map( $swap, $posts ) : $posts, 10, 2 );
} );

add_action( 'admin_post_hero_pages', function () {
	if ( ! current_user_can( 'edit_theme_options' ) || ! current_user_can( 'edit_others_pages' ) || ! current_user_can( 'publish_pages' ) ) {
		wp_die( 'You can’t change these pages.', 403 );
	}
	check_admin_referer( 'hero_pages' );
	[ $do, $path ] = explode( ':', sanitize_text_field( wp_unslash( $_POST['do'] ?? '' ) ), 2 ) + array( '', '' );
	$fails         = array();
	if ( in_array( $do, array( 'on', 'off' ), true ) ) {
		foreach ( 'all' === $path ? array_keys( hero_pages() ) : array( $path ) as $p ) {
			$r = 'on' === $do ? hero_switch_on( $p ) : hero_switch_off( $p );
			if ( is_wp_error( $r ) ) {
				$fails[] = "$p: " . $r->get_error_message();
			}
		}
	}
	set_transient( 'hero_said_' . get_current_user_id(), $fails ? array( 'error', implode( ' ', $fails ) ) : array( 'success', 'on' === $do ? 'Switched to the new design.' : 'Put back the way it was.' ), MINUTE_IN_SECONDS );
	wp_safe_redirect( admin_url( 'themes.php?page=hero-site' ) );
	exit;
} );

function hero_setup_screen(): void {
	$said = get_transient( 'hero_said_' . get_current_user_id() );
	if ( $said ) {
		delete_transient( 'hero_said_' . get_current_user_id() );
		printf( '<div class="notice notice-%s"><p>%s</p></div>', esc_attr( $said[0] ), esc_html( $said[1] ) );
	}
	$button = fn( $do, $label, $class = 'button' ) => sprintf( '<button class="%s" name="do" value="%s">%s</button>', esc_attr( $class ), esc_attr( $do ), esc_html( $label ) );
	?>
	<h2>Pages</h2>
	<p>Each page keeps its old version until you switch it back. Nothing changes for visitors until you switch a page on.</p>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
		<input type="hidden" name="action" value="hero_pages">
		<?php wp_nonce_field( 'hero_pages' ); ?>
		<table class="widefat striped" style="max-width:860px">
			<thead><tr><th scope="col">Page</th><th scope="col">Address</th><th scope="col">Now showing</th><th scope="col">Change</th></tr></thead>
			<tbody>
			<?php foreach ( hero_pages() as $path => $def ) :
				$state = hero_page_state( $path );
				$page  = hero_find_page( $path );
				?>
				<tr>
					<th scope="row"><?php echo esc_html( $def['title'] ); ?></th>
					<td><a href="<?php echo esc_url( home_url( $path ) ); ?>"><?php echo esc_html( $path ); ?></a></td>
					<td><?php echo esc_html( array( 'on' => 'New design', 'old' => 'Old page', 'missing' => 'No page yet' )[ $state ] ); ?></td>
					<td>
						<?php if ( 'on' === $state ) : ?>
							<a class="button" href="<?php echo esc_url( (string) get_edit_post_link( $page->ID ) ); ?>">Edit</a>
							<?php echo $button( "off:$path", 'Put the old page back' ); // phpcs:ignore ?>
						<?php else : ?>
							<a class="button" href="<?php echo esc_url( add_query_arg( 'hero_preview', rawurlencode( $path ), home_url( '/' ) ) ); ?>">Preview</a>
							<?php echo $button( "on:$path", 'Switch on' ); // phpcs:ignore ?>
						<?php endif; ?>
					</td>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>
		<p>
			<?php echo $button( 'on:all', 'Switch every page on', 'button button-primary' ) . ' ' . $button( 'off:all', 'Put every old page back' ); // phpcs:ignore ?>
		</p>
	</form>
	<p class="description">Putting an old page back drops edits you made to the new one. WordPress keeps them under Revisions on that page. After switching, clear the Cloudflare cache for the pages you changed.</p>
	<?php
}

if ( defined( 'WP_CLI' ) && WP_CLI ) {
	/**
	 * Switch herobase pages between the old and new design.
	 *
	 * ## OPTIONS
	 *
	 * <action>
	 * : status, on or off
	 *
	 * [<path>]
	 * : One page, such as /start. Leave out for every page.
	 */
	WP_CLI::add_command( 'hero', function ( $args ) {
		$paths = isset( $args[1] ) ? array( $args[1] ) : array_keys( hero_pages() );
		foreach ( $paths as $path ) {
			if ( ! isset( hero_pages()[ $path ] ) ) {
				WP_CLI::error( "Unknown page: $path" );
			}
			if ( in_array( $args[0], array( 'on', 'off' ), true ) ) {
				$r = 'on' === $args[0] ? hero_switch_on( $path ) : hero_switch_off( $path );
				if ( is_wp_error( $r ) ) {
					WP_CLI::warning( "$path: " . $r->get_error_message() );
				}
			}
			WP_CLI::log( str_pad( $path, 20 ) . hero_page_state( $path ) );
		}
	} );
}
