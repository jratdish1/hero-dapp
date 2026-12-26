<?php
defined( 'ABSPATH' ) || exit;
$vets_id   = vets_canvas_id();
$vets_lang = get_post_meta( $vets_id, '_vets_canvas_lang', true );
$vets_attr = get_post_meta( $vets_id, '_vets_canvas_bodyattr', true );
?><!DOCTYPE html>
<html lang="<?php echo esc_attr( $vets_lang ? $vets_lang : 'en' ); ?>">
<head>
<?php echo get_post_meta( $vets_id, '_vets_canvas_head', true ); // phpcs:ignore -- admin-authored original <head> assets ?>
<?php if ( 'spa' === get_post_meta( $vets_id, '_vets_canvas_mode', true ) ) { $vets_sh = vets_canvas_spa_shell(); echo $vets_sh['head']; } // phpcs:ignore -- app shell assets ?>
<?php wp_head(); ?>
</head>
<body <?php echo $vets_attr; // phpcs:ignore -- admin-authored original body attributes ?>>
<?php echo vets_canvas_body( $vets_id ); // phpcs:ignore -- admin-authored original body ?>
<?php wp_footer(); ?>
</body>
</html>
