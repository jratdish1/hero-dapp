<?php
/** Small helpers that write ordinary WordPress block markup, so every page opens cleanly in the block editor. */
defined( 'ABSPATH' ) || exit;

function m_block( string $name, array $attrs = array(), ?string $inner = null ): string {
	$json = $attrs ? ' ' . serialize_block_attributes( $attrs ) : '';
	return null === $inner ? "<!-- wp:$name$json /-->\n\n" : "<!-- wp:$name$json -->\n$inner\n<!-- /wp:$name -->\n\n";
}

function m_p( string $html, string $style = '' ): string {
	$class = $style ? "is-style-hero-$style" : '';
	return m_block( 'paragraph', $class ? array( 'className' => $class ) : array(), $class ? "<p class=\"$class\">$html</p>" : "<p>$html</p>" );
}

function m_h( string $text, int $level = 2 ): string {
	return m_block( 'heading', 2 === $level ? array() : array( 'level' => $level ), "<h$level class=\"wp-block-heading\">$text</h$level>" );
}

function m_list( array $items, string $style = '', bool $ordered = false ): string {
	$class = $style ? "is-style-hero-$style" : '';
	$tag   = $ordered ? 'ol' : 'ul';
	$inner = implode( "\n\n", array_map( fn( $i ) => rtrim( m_block( 'list-item', array(), "<li>$i</li>" ) ), $items ) );
	return m_block( 'list', array_filter( array( 'ordered' => $ordered, 'className' => $class ) ), "<$tag class=\"" . trim( "wp-block-list $class" ) . "\">$inner</$tag>" );
}

function m_table( array $head, array $rows ): string {
	$cells = fn( $tag, $r ) => '<tr>' . implode( '', array_map( fn( $c ) => "<$tag>$c</$tag>", $r ) ) . '</tr>';
	return m_block( 'table', array( 'hasFixedLayout' => false ), '<figure class="wp-block-table"><table><thead>' . $cells( 'th', $head ) . '</thead><tbody>' . implode( '', array_map( fn( $r ) => $cells( 'td', $r ), $rows ) ) . '</tbody></table></figure>' );
}

/** @param array<int,array{0:string,1:string}> $buttons label, address */
function m_buttons( array $buttons ): string {
	$inner = implode( "\n\n", array_map( fn( $b ) => rtrim( m_block( 'button', array(), '<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="' . esc_url( $b[1] ) . "\">$b[0]</a></div>" ) ), $buttons ) );
	return m_block( 'buttons', array(), "<div class=\"wp-block-buttons\">$inner</div>" );
}

function m_details( string $question, string $answer ): string {
	return m_block( 'details', array(), "<details class=\"wp-block-details\"><summary>$question</summary>" . rtrim( m_p( $answer ) ) . '</details>' );
}

function m_video( string $src, string $caption ): string {
	return m_block( 'video', array(), '<figure class="wp-block-video"><video controls src="' . esc_url( $src ) . "\"></video><figcaption class=\"wp-element-caption\">$caption</figcaption></figure>" );
}

function m_audio( string $src, string $caption ): string {
	return m_block( 'audio', array(), '<figure class="wp-block-audio"><audio controls src="' . esc_url( $src ) . "\" preload=\"none\"></audio><figcaption class=\"wp-element-caption\">$caption</figcaption></figure>" );
}

/** A full-width band. */
function m_band( string $inner, string $style = '', string $anchor = '' ): string {
	$class = $style ? "is-style-hero-$style" : '';
	$attrs = array( 'tagName' => 'section', 'align' => 'full' ) + ( $class ? array( 'className' => $class ) : array() ) + array( 'layout' => array( 'type' => 'constrained', 'contentSize' => '1240px' ) );
	return m_block( 'group', $attrs, sprintf( '<section class="%s"%s>%s</section>', trim( "wp-block-group alignfull $class" ), $anchor ? " id=\"$anchor\"" : '', rtrim( $inner ) ) );
}

/** Columns with the given widths in percent. */
function m_columns( array $columns, string $class = '' ): string {
	$inner = '';
	foreach ( $columns as [ $width, $html ] ) {
		$inner .= $width
			? m_block( 'column', array( 'width' => "$width%" ), "<div class=\"wp-block-column\" style=\"flex-basis:$width%\">" . rtrim( $html ) . '</div>' )
			: m_block( 'column', array(), '<div class="wp-block-column">' . rtrim( $html ) . '</div>' );
	}
	return m_block( 'columns', $class ? array( 'className' => $class ) : array(), '<div class="' . trim( "wp-block-columns $class" ) . '">' . rtrim( $inner ) . '</div>' );
}

/** The usual section: what it's about on the left, the substance on the right. */
function m_split( string $title, string $say, string $inner, string $style = '' ): string {
	return m_band( m_columns( array( array( 34, m_h( $title ) . ( $say ? m_p( $say ) : '' ) ), array( 66, $inner ) ), 'hero-split' ), $style );
}

function m_head( string $title, string $lead, string $ribbon, string $icon ): string {
	return m_block( 'hero/page-head', array( 'ribbon' => $ribbon, 'icon' => $icon ), rtrim( m_h( $title, 1 ) . m_p( $lead, 'lead' ) ) );
}

function m_link( string $text, string $url ): string {
	return '<a href="' . esc_url( $url ) . "\">$text</a>";
}
