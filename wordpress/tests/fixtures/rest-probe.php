<?php
define( 'ABSPATH', __DIR__ . '/' );
define( 'REST_REQUEST', true );
$hooks = array();
$post = (object) array( 'ID' => 17, 'post_name' => 'media' );
$_SERVER['REQUEST_URI'] = '/wp-json/wp/v2/pages/17';
function is_admin() { return false; }
function is_singular( $type = '' ) { return true; }
function get_queried_object_id() { return 17; }
function get_post( $id ) { global $post; return $post; }
function home_url( $path = '/' ) { return 'https://herobase.io/'; }
function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
function get_post_meta( $id, $key, $single ) { return 'spa'; }
function add_filter( $name, $fn, $priority = 10 ) { global $hooks; $hooks[ $name ] = $fn; }
require dirname( __DIR__, 2 ) . '/mu-plugins/vets-herobase-media.php';
$before = file_get_contents( __DIR__ . '/herobase-media-before.html' );
$after = call_user_func( $hooks['the_content'], $before );
echo $before === $after ? 'REST probe: unchanged' : 'REST probe: changed';
