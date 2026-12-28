<?php
/**
 * The content of every page this theme can switch on, in plain block markup.
 * After a page is switched on, edit it in WordPress like any other page. This file is only the starting point.
 */
defined( 'ABSPATH' ) || exit;

/** @return array<string,array{title:string,seo:string,desc:string,body:callable}> keyed by address */
function hero_pages(): array {
	static $pages = null;
	if ( null !== $pages ) {
		return $pages;
	}
	$pages = array();
	foreach ( array(
		array( '/', 'Home', 'HERO | The challenge coin, on chain', 'HERO is a crypto token on PulseChain and Base, built by a Marine veteran for veterans and first responders. See the supply, the tools and the contracts.', 'hero_page_home' ),
		array( '/start', 'Start here', 'Start here: your first day with HERO', 'Set up a wallet, add PulseChain or Base, and buy a small amount of HERO without getting caught by a fake.', 'hero_page_start' ),
		array( '/bootcamp', 'Boot Camp', 'Boot Camp: learn pools, farms and staking | HERO', 'Five plain lessons, from your first swap to staking, with what each step pays and what it can cost you.', 'hero_page_bootcamp' ),
		array( '/explainer', 'What HERO is', 'What HERO is, in plain words', 'What the HERO token, app, cards and votes do, who runs them, and what they can’t promise.', 'hero_page_explainer' ),
		array( '/tokenomics', 'Tokenomics', 'HERO tokenomics: supply, trading fees and contracts', 'Where all 100 million PulseChain HERO sit, what a trade costs on each network, and where the fee goes.', 'hero_page_tokenomics' ),
		array( '/ecosystem', 'Ecosystem', 'The HERO ecosystem: tools and partners', 'Every tool in the HERO app, and the outside exchanges, farms and services it works with.', 'hero_page_ecosystem' ),
		array( '/directory', 'Directory', 'PulseChain and Base directory | HERO', 'A searchable list of exchanges, wallets, bridges, charts and tools for PulseChain and Base.', 'hero_page_directory' ),
		array( '/media', 'Media', 'HERO media: videos, songs and weekly threads', 'Watch the HERO videos, play the community’s songs and read the weekly PulseChain threads.', 'hero_page_media' ),
		array( '/community', 'News', 'HERO news and updates', 'Updates from the team behind HERO and VETS.', 'hero_page_news' ),
		array( '/community-hub', 'Community hub', 'HERO community: official channels', 'The official HERO accounts on Telegram, X and YouTube, and how to spot a fake one.', 'hero_page_hub' ),
		array( '/dao', 'Community votes', 'How HERO community votes work', 'Who can vote, what a vote does, and what it doesn’t do. One account, one wallet, one advisory vote.', 'hero_page_dao' ),
		array( '/bots', 'ABLE Bots', 'ABLE Bots: what they do and their status | HERO', 'What the ABLE trading bots are built to do, what can go wrong, and why there are no numbers here yet.', 'hero_page_bots' ),
		array( '/giveaways', 'Giveaways', 'HERO giveaways: status and rules', 'There’s no HERO giveaway running right now. Here’s how to tell a real one from a scam.', 'hero_page_giveaways' ),
		array( '/holder-rewards', 'Holder rewards', 'HERO holder rewards: status', 'No holder payout is scheduled. See what holding HERO does today and what a real payout would show you.', 'hero_page_rewards' ),
		array( '/beta-disclaimer', 'Beta disclaimer', 'Beta disclaimer | HERO', 'The HERO app is in public beta. Read the terms and the risks before you use it.', 'hero_page_disclaimer' ),
		array( '/disclaimer', 'Disclaimer', 'Disclaimer | HERO', 'The terms and risk disclosures for using the HERO app.', 'hero_page_disclaimer' ),
	) as [ $path, $title, $seo, $desc, $body ] ) {
		$pages[ $path ] = compact( 'title', 'seo', 'desc', 'body' );
	}
	return $pages;
}

function hero_page_content( string $path ): string {
	return trim( ( hero_pages()[ $path ]['body'] )() ) . "\n";
}

/** Boot Camp's five steps. The last part of each is what to watch for. */
function hero_steps_list(): string {
	return m_list( array_map( fn( $s ) => "<strong>$s[0]</strong> $s[1] <em>Watch for: $s[2]</em>", hero_facts()['steps'] ), 'steps', true );
}

function hero_page_home(): string {
	return m_block( 'hero/coin', array(), rtrim(
		m_h( 'The challenge coin, on chain', 1 )
		. m_p( 'HERO is a crypto token on PulseChain and Base, built by a Marine veteran for veterans and first responders.', 'lead' )
		. m_buttons( array( array( 'Open the dashboard', '/dashboard' ) ) )
		. m_p( m_link( 'New here? Start with day one', '/start' ) )
	) )
	. m_block( 'hero/supply' )
	. m_block( 'hero/toolkit' )
	. m_block( 'hero/ranks' )
	. m_band( m_h( 'Boot Camp: five steps, no experience needed' ) . hero_steps_list() . m_p( m_link( 'Take the full Boot Camp', '/bootcamp' ) ) )
	. m_band(
		m_h( 'The mission is people' )
		. m_p( 'VIC Foundation is a 501(c)(3) nonprofit founded by a United States Marine Corps veteran. HERO and VETS are its community tokens.', 'lead' )
		. m_columns( array(
			array( 0, m_h( 'Direct Action Fund', 3 ) . m_p( 'Emergency money for veterans and first responders facing sudden hardship.' ) ),
			array( 0, m_h( 'Crypto Literacy Initiative', 3 ) . m_p( 'Free lessons on blockchain and crypto for veterans.' ) ),
			array( 0, m_h( 'Community Connect', 3 ) . m_p( 'Mentoring, events and peer support between veterans, first responders and their neighbors.' ) ),
		) )
		. m_buttons( array( array( 'Donate to VIC Foundation', 'https://vicfoundation.com/#donate' ) ) )
		. m_p( 'Buying HERO or VETS is not a donation. To give, use the Foundation’s donation page.' ),
		'earth'
	)
	. m_split( 'Don’t take our word for it', 'Fake tokens copy names and logos. They can’t copy an address. Match every character before you sign anything.', m_block( 'hero/contracts' ), 'panel' );
}

function hero_page_start(): string {
	return m_head( 'Your first day with HERO', 'Set up a wallet, buy a small amount, and make sure it’s the real thing.', 't4 k1 g1', 'compass' )
	. m_band( m_list( array(
		'<strong>Get a wallet</strong> A wallet is an app that holds your keys. ' . m_link( 'Rabby', 'https://rabby.io' ) . ' and ' . m_link( 'MetaMask', 'https://metamask.io' ) . ' both work with PulseChain and Base. <em>Watch for: ads. Type the address yourself, because fake wallet apps buy search ads.</em>',
		'<strong>Write down the recovery phrase</strong> It’s a list of words that can rebuild your wallet. Put it on paper: no photos, no email, no notes app. <em>Watch for: anyone who asks for it. Nobody from HERO ever will.</em>',
		'<strong>Add the network</strong> PulseChain and Base are separate networks. Pick one to start. The settings are in the table below. <em>Watch for: pop-ups offering to add a network for you on a site you don’t know.</em>',
		'<strong>Get some gas</strong> Every transaction costs a little of the network’s own coin: PLS on PulseChain, ETH on Base. Without it, nothing else works. <em>Watch for: sending ETH on the wrong network. Check the network name before you send.</em>',
		'<strong>Buy a small amount</strong> Match the contract address, buy an amount you could lose, and see it arrive before you buy more. <em>Watch for: price impact. HERO’s pools are small, so a big buy pushes the price up against you.</em>',
	), 'steps', true ) )
	. m_split( 'Add the network', 'Most wallets add these with one tap. If yours doesn’t, copy the row by hand.', m_table(
		array( 'Setting', 'PulseChain', 'Base' ),
		array(
			array( 'Chain ID', '369', '8453' ),
			array( 'RPC address', 'https://rpc.pulsechain.com', 'https://mainnet.base.org' ),
			array( 'Coin', 'PLS', 'ETH' ),
			array( 'Explorer', m_link( 'scan.pulsechain.com', 'https://scan.pulsechain.com' ), m_link( 'basescan.org', 'https://basescan.org' ) ),
		)
	), 'panel' )
	. m_split( 'Match the address', 'These are the only real HERO and VETS contracts. Copy from here, not from a chat message.', m_block( 'hero/contracts' ) )
	. m_split( 'Moving money to PulseChain', '',
		m_p( 'The official bridge from Ethereum is at ' . m_link( 'bridge.pulsechain.com', 'https://bridge.pulsechain.com' ) . '. Type it in yourself and bookmark it.' )
		. m_p( 'Fake PulseChain bridges are one of the most common traps. They look right, ask you to connect, then empty the wallet. If a bridge came to you through an ad, a reply or a private message, close it.', 'warning' ), 'panel' )
	. m_split( 'Questions people ask', '',
		m_details( 'How much should I start with?', 'An amount you’d be fine losing. Prices swing hard and there’s no guarantee you can sell for what you paid.' )
		. m_details( 'What does a trade cost?', 'Three things: the exchange’s pool fee, HERO’s own fee, and price impact. The ' . m_link( 'tokenomics page', '/tokenomics' ) . ' shows HERO’s fee on each network, and the swap page works out all three for your amount.' )
		. m_details( 'I bought HERO and can’t see it. Where is it?', 'Your wallet may not list it yet. Choose “Import token” or “Add token” and paste the contract address from this page.' )
		. m_details( 'Someone messaged me offering help. Is that normal?', 'No. Treat it as a scam. Nobody from HERO will ask for your recovery phrase, ask you to “validate” a wallet, or ask you to send coins to get coins.' ) )
	. m_band( m_h( 'Ready for the next part?' ) . m_block( 'hero/app-button', array( 'path' => '/swap', 'label' => 'See what a buy costs' ) ) . m_p( m_link( 'Go to Boot Camp', '/bootcamp' ) ), 'panel' );
}

function hero_page_bootcamp(): string {
	return m_head( 'Boot Camp', 'Five lessons, from your first swap to staking. Take them in order.', 'z2 g1 k1 g2', 'tent' )
	. m_band( hero_steps_list() )
	. m_split( 'What a pool pays you', '',
		m_p( 'A pool holds two tokens, and every trade through it pays a small fee. That fee is split between the people who filled the pool, by how much each one put in.' )
		. m_p( 'Farms add a bonus on top. You hand over your pool tokens for safekeeping, and the farm pays you in its own token. That bonus shrinks as more people join, and the token it pays in can fall.' ), 'panel' )
	. m_split( 'What a pool can cost you', 'When one token moves and the other doesn’t, the pool sells the winner on your behalf. Compared with just holding both, here’s how far behind you’d be before fees.', m_table(
		array( 'If one token’s price', 'You end up behind by' ),
		array( array( 'goes up 1.5 times', '2.0%' ), array( 'doubles', '5.7%' ), array( 'triples', '13.4%' ), array( 'goes up 5 times', '25.5%' ) )
	) . m_p( 'Drops hurt the same way: halving costs the same as doubling. Traders call this impermanent loss, and it only goes away if the price comes back.' ) )
	. m_split( 'Where the HERO farms are', 'All three are outside sites with their own rules and risks. HERO doesn’t run them.', m_table(
		array( 'Pool', 'Farm', 'Pool number' ),
		array(
			array( 'HERO / TruFarm', m_link( 'TruFarms', 'https://trufarms.io/farms' ), '9' ),
			array( 'HERO / PLS', m_link( 'Emit Farm', 'https://emit.farm/farms' ), '67' ),
			array( 'VETS / PLS', m_link( 'RhinoFi', 'https://www.rhinofi.win/dapp' ), '1' ),
		)
	) . m_p( 'RhinoFi on PulseChain is at rhinofi.win. The site at rhino.fi is a different company.', 'warning' ) . m_block( 'hero/app-button', array( 'path' => '/stake', 'label' => 'See the pools' ) ), 'panel' )
	. m_split( 'The loop', 'The crew calls this the infinite money printer. It’s a nickname, not a promise. Every step depends on real trading and real funding, and any step can lose money.', m_block( 'hero/flywheel' ) );
}

function hero_page_explainer(): string {
	return m_head( 'HERO in plain words', 'What it is, what it does, and what it can’t promise.', 'g2 t2 s1', 'book-open' )
	. m_band( m_video( '/hero-explainer-edited.mp4', 'The HERO explainer video' ) )
	. m_split( 'The pieces', '', m_list( array(
		'<strong>The token</strong> HERO is a crypto token on PulseChain and Base. VETS is its smaller partner, on PulseChain only.',
		'<strong>The app</strong> A place to check prices, look up a wallet, compare the real cost of a buy, stake and vote. You sign every transaction in your own wallet.',
		'<strong>The mission</strong> VIC Foundation, a 501(c)(3) nonprofit started by a Marine Corps veteran. Half of HERO’s trading fee goes to a donation wallet.',
		'<strong>The cards</strong> HERO Cards are collectible NFTs of troops, first responders and historic warriors, with a military rank based on how much HERO you hold.',
		'<strong>The votes</strong> The community can suggest ideas and vote on them. Votes are advice to the team.',
	), 'rows' ), 'panel' )
	. m_split( 'What it can’t promise', '', m_list( array(
		'<strong>A price</strong> HERO can go to zero. So can any token.',
		'<strong>An income</strong> Farm and staking rates change daily, and rewards last only while they’re funded.',
		'<strong>Perfect safety</strong> The PulseChain token was audited in November 2025. An audit lowers the risk. It doesn’t remove it.',
	), 'rows' ) )
	. m_band( m_h( 'Check it yourself' ) . m_p( 'The supply, the fees and the contracts are all public.' ) . m_buttons( array( array( 'See the numbers', '/tokenomics' ) ) ) . m_p( m_link( 'Or start from day one', '/start' ) ), 'panel' );
}

function hero_page_tokenomics(): string {
	return m_head( 'HERO tokenomics', 'How many tokens there are, who holds them, what a trade costs and where that fee goes.', 'g3 t2 s1 z1', 'landmark' )
	. m_block( 'hero/supply' )
	. m_block( 'hero/fees' )
	. m_split( 'The tokens', 'PulseChain HERO and Base HERO are separate contracts. Buying one doesn’t give you the other.', m_table(
		array( 'Token', 'Network', 'Total supply' ),
		array( array( 'HERO', 'PulseChain', '100,000,000' ), array( 'HERO', 'Base', '100,000,000' ), array( 'VETS', 'PulseChain', '1,000,000' ) )
	), 'panel' )
	. m_split( 'Contracts and proof', '', m_block( 'hero/contracts' ) )
	. m_split( 'Before you buy', '', m_list( array(
		'<strong>Small pools</strong> A large buy or sell moves the price a lot. Check the impact first.',
		'<strong>Large holders</strong> A few wallets hold a lot of HERO. If one sells, the price drops for everyone.',
		'<strong>Owner controls</strong> The contract owner can change the fee, up to 15%, and choose which pools are charged.',
	), 'rows' ), 'panel' );
}

function hero_page_ecosystem(): string {
	return m_head( 'The HERO ecosystem', 'Every tool in the app, and the outside projects it works with.', 's2 k1 t2 g1', 'network' )
	. m_split( 'In the app', 'Anything marked paused is off while contract keys are rotated.', m_block( 'hero/tool-list' ) )
	. m_split( 'Outside projects', 'Each one runs itself, with its own rules and risks. HERO doesn’t control them.', m_list( array(
		'<strong>' . m_link( 'PulseX', 'https://app.pulsex.com' ) . '</strong> The exchange where HERO’s PulseChain pools live.',
		'<strong>' . m_link( 'Aerodrome', 'https://aerodrome.finance' ) . '</strong> The bigger of HERO’s two pools on Base.',
		'<strong>' . m_link( 'Uniswap', 'https://app.uniswap.org' ) . '</strong> HERO’s second pool on Base.',
		'<strong>' . m_link( 'Emit Farm', 'https://emit.farm/farms' ) . '</strong> Farms the HERO / PLS pool.',
		'<strong>' . m_link( 'TruFarms', 'https://trufarms.io/farms' ) . '</strong> Farms the HERO / TruFarm pool.',
		'<strong>' . m_link( 'RhinoFi', 'https://www.rhinofi.win/dapp' ) . '</strong> Farms the VETS / PLS pool.',
		'<strong>' . m_link( 'SquirrelSwap', 'https://squirrels.pro' ) . '</strong> Fills HERO limit orders on PulseChain.',
		'<strong>' . m_link( 'Midgard', 'https://midgard.wtf/' ) . '</strong> A PulseChain explorer.',
		'<strong>' . m_link( 'SpyWolf', 'https://spywolf.co' ) . '</strong> Audited the PulseChain HERO token in November 2025 and issued the team’s identity (KYC) certificate.',
	), 'rows' ), 'panel' )
	. m_split( 'The people behind it', '', m_list( array(
		'<strong>' . m_link( 'VIC Foundation', 'https://vicfoundation.com/' ) . '</strong> The 501(c)(3) nonprofit HERO was built to support.',
		'<strong>' . m_link( 'RegenValor', 'https://regenvalor.com/' ) . '</strong> A separate wellness company from the same founder.',
	), 'rows' ) . m_p( m_link( 'Looking for something else? Search the full directory', '/directory' ) ) );
}

function hero_page_directory(): string {
	$groups = array(
		'Exchanges'          => array(
			array( 'PulseX', 'https://app.pulsex.com', 'The largest exchange on PulseChain.' ),
			array( '9inch', 'https://9inch.io', 'PulseChain exchange with limit orders.' ),
			array( 'PHUX', 'https://phux.io', 'PulseChain exchange with weighted pools.' ),
			array( '0xTide', 'https://0xtide.com', 'PulseChain exchange with fees that adjust.' ),
			array( 'CURV', 'https://curv.fi', 'Compares prices and arranges direct swaps on PulseChain.' ),
			array( 'SquirrelSwap', 'https://squirrels.pro', 'PulseChain price comparison, repeat buys and limit orders.' ),
			array( 'Aerodrome', 'https://aerodrome.finance', 'Base exchange with a HERO / ETH pool.' ),
			array( 'Uniswap', 'https://app.uniswap.org', 'Base exchange with a second HERO / ETH pool.' ),
		),
		'Farms and lending'  => array(
			array( 'Emit Farm', 'https://emit.farm/farms', 'Farms the HERO / PLS pool.' ),
			array( 'TruFarms', 'https://trufarms.io/farms', 'Farms the HERO / TruFarm pool.' ),
			array( 'RhinoFi', 'https://www.rhinofi.win/dapp', 'Farms the VETS / PLS pool.' ),
			array( 'HEX', 'https://hex.com', 'Time-locked staking.' ),
			array( 'Liquid Loans', 'https://liquidloans.io', 'Borrowing on PulseChain.' ),
			array( 'Spark Swap', 'https://sparkswap.xyz', 'Lending and borrowing on PulseChain.' ),
			array( 'Vouch', 'https://vouch.run', 'PulseChain staking dashboard.' ),
		),
		'Charts and explorers' => array(
			array( 'PulseScan', 'https://scan.pulsechain.com', 'PulseChain’s block explorer.' ),
			array( 'BaseScan', 'https://basescan.org', 'Base’s block explorer.' ),
			array( 'Midgard', 'https://midgard.wtf/', 'Another PulseChain explorer.' ),
			array( 'DexScreener', 'https://dexscreener.com', 'Live charts for HERO and VETS.' ),
			array( 'GeckoTerminal', 'https://geckoterminal.com', 'Charts from CoinGecko.' ),
			array( 'PlsCharts', 'https://plscharts.com', 'PulseChain token charts.' ),
			array( 'HEXPulse', 'https://hexpulse.info', 'HEX and PulseChain figures.' ),
			array( 'PLSFolio', 'https://plsfolio.com', 'PulseChain portfolio tracker.' ),
			array( 'ProveX', 'https://provex.io', 'PulseChain market cap rankings.' ),
		),
		'Wallets'            => array(
			array( 'Rabby', 'https://rabby.io', 'Shows what a transaction will do before you sign.' ),
			array( 'MetaMask', 'https://metamask.io', 'The best-known wallet. Add PulseChain by hand.' ),
			array( 'Coinbase Wallet', 'https://wallet.coinbase.com', 'Supports Base out of the box.' ),
			array( 'TokenPocket', 'https://tokenpocket.pro', 'Phone wallet for many networks.' ),
		),
		'Bridges and buying' => array(
			array( 'PulseChain bridge', 'https://bridge.pulsechain.com', 'The official bridge between Ethereum and PulseChain.' ),
			array( 'Superbridge', 'https://superbridge.app/?fromChainId=1&toChainId=8453', 'For moving money between Ethereum and Base. Base’s own docs send people here.' ),
			array( 'Portal', 'https://portalbridge.com', 'Bridge between many networks.' ),
			array( 'Coinbase', 'https://coinbase.com', 'Exchange that can send straight to Base.' ),
			array( 'ChangeAngel', 'https://changeangel.io', 'Buy PulseChain coins with a card.' ),
		),
		'Safety and tools'   => array(
			array( 'HERO approval check', '/approvals', 'See and cut off contracts that can spend your tokens.' ),
			array( 'Revoke.cash', 'https://revoke.cash', 'The same job, for any token on many networks.' ),
			array( 'PLStart', 'https://plstart.me', 'A beginner’s guide to PulseChain.' ),
			array( 'BandoX', 'https://t.me/BandoXBot', 'Portfolio tracker inside Telegram.' ),
			array( 'NFT Nutters', 'https://nftnutters.com', 'PulseChain NFT market and tools.' ),
			array( 'The Pulse Tube', 'https://thepulsetube.com', 'PulseChain videos.' ),
		),
	);
	$body = '';
	foreach ( $groups as $name => $entries ) {
		$body .= m_h( $name, 3 ) . m_list( array_map( fn( $e ) => '<strong>' . m_link( $e[0], $e[1] ) . "</strong> $e[2]", $entries ), 'rows' );
	}
	return m_head( 'Directory', 'Exchanges, wallets, bridges, charts and tools for PulseChain and Base.', 't1 s3 t1', 'map' )
	. m_band( m_p( 'Being listed here isn’t an endorsement, and most of these sites are run by strangers. Check the address in your browser before you connect a wallet.', 'warning' ) . m_block( 'hero/filter', array( 'label' => 'Search the directory' ), rtrim( $body ) ) );
}

function hero_page_media(): string {
	$files = 'https://files.manuscdn.com/user_upload_by_module/session_file/310519663472861536/';
	return m_head( 'Watch and listen', 'Videos, songs and weekly threads from the HERO community.', 'z4 k1 g1', 'circle-play' )
	. m_band( m_video( $files . 'TpBuoUpQVyJrFzak.mp4', 'HERO music video' ) )
	. m_band( m_h( 'More videos' ) . m_columns( array(
		array( 0, m_video( $files . 'huWiGvNsWyNdFTxB.mp4', 'HERO, worldwide' ) ),
		array( 0, m_video( $files . 'ksLvgZRExNUgirMD.mp4', 'HERO, USA' ) ),
	) ), 'panel' )
	. m_split( 'Songs', 'Made by and for the community.', m_audio( $files . 'tltFDkLmQuGvHOQY.mp3', 'Salute to VETS' ) . m_audio( $files . 'yuhFIYUTLJbVpCLj.WAV', 'VETS Song #1' ) . m_audio( $files . 'OHfJfJwCmEStjnum.mp3', 'Corey Meme Song' ) )
	. m_split( 'Weekly threads', 'The week on PulseChain, posted on X.', m_list( array(
		'<strong>' . m_link( 'Monster Thread #52', 'https://x.com/CrypMvs/status/2051247846675104165' ) . '</strong> By CrypMvs.',
		'<strong>' . m_link( 'Monster Thread #51', 'https://x.com/CrypMvs/status/2048687020168638465' ) . '</strong> By CrypMvs.',
	), 'rows' ), 'panel' )
	. m_split( 'Reporters and creators', '', m_p( 'Writing or filming something about HERO? Reach the team in the ' . m_link( 'official Telegram', 'https://t.me/VetsInCrypto/1' ) . '. The ' . m_link( 'whitepaper', 'https://docs.vicfoundation.com/' ) . ' has the background.' ) );
}

function hero_page_news(): string {
	$post = m_block( 'post-date', array( 'format' => 'F j, Y, g:i A T' ) ) . m_block( 'post-title', array( 'level' => 2, 'isLink' => false ) ) . m_block( 'post-featured-image' ) . m_block( 'post-content', array( 'layout' => array( 'type' => 'default' ) ) );
	$none = m_p( 'Nothing posted yet. The latest word goes out on ' . m_link( 'X', 'https://x.com/hero501c3' ) . ' and in ' . m_link( 'Telegram', 'https://t.me/VetsInCrypto/1' ) . '.' );
	$more = m_block( 'query-pagination-previous' ) . m_block( 'query-pagination-numbers' ) . m_block( 'query-pagination-next' );
	$loop = m_block( 'post-template', array(), rtrim( $post ) ) . m_block( 'query-pagination', array(), rtrim( $more ) ) . m_block( 'query-no-results', array(), rtrim( $none ) );
	return m_head( 'News', 'Updates from the team behind HERO and VETS.', 's3 t2 s1', 'newspaper' )
	. m_band( m_block( 'query', array( 'queryId' => 1, 'query' => array( 'perPage' => 5, 'pages' => 0, 'offset' => 0, 'postType' => 'post', 'order' => 'desc', 'orderBy' => 'date', 'author' => '', 'search' => '', 'exclude' => array(), 'sticky' => '', 'inherit' => false ), 'className' => 'hero-news' ), '<div class="wp-block-query hero-news">' . rtrim( $loop ) . '</div>' ) );
}

function hero_page_hub(): string {
	return m_head( 'Community hub', 'Where HERO holders talk, and which accounts are really ours.', 'g1 t3 g1', 'users' )
	. m_split( 'Official channels', 'If it isn’t on this list, treat it as someone else’s.', m_list( array(
		'<strong>' . m_link( 'Telegram', 'https://t.me/VetsInCrypto/1' ) . '</strong> Vets In Crypto, the community chat.',
		'<strong>' . m_link( 'X', 'https://x.com/hero501c3' ) . '</strong> @hero501c3. News and announcements.',
		'<strong>' . m_link( 'YouTube', 'https://www.youtube.com/@LIFEWAVEPATCH1' ) . '</strong> Video updates.',
		'<strong>' . m_link( 'Facebook', 'https://www.facebook.com/profile.php?id=61574659498767' ) . '</strong> VIC Foundation’s page.',
		'<strong>' . m_link( 'Instagram', 'https://www.instagram.com/vicfoundation' ) . '</strong> @vicfoundation.',
		'<strong>' . m_link( 'TikTok', 'https://www.tiktok.com/@vicfoundation' ) . '</strong> @vicfoundation.',
	), 'rows' ), 'panel' )
	. m_split( 'Spot a fake', 'Scammers copy the name, the picture and the tone. These give them away.', m_list( array(
		'<strong>They message you first</strong> Real help happens in the group, where everyone can see it.',
		'<strong>They ask for your phrase</strong> Nobody needs it. Anyone who asks is stealing.',
		'<strong>They want coins up front</strong> No refund, airdrop or prize needs a payment first.',
		'<strong>They’re in a hurry</strong> “Only ten minutes left” is there to stop you checking.',
	), 'rows' ) )
	. m_split( 'Join in', '', m_list( array(
		'<strong>' . m_link( 'Read the news', '/community' ) . '</strong> What the team has been working on.',
		'<strong>' . m_link( 'Vote on ideas', '/dao' ) . '</strong> Suggest something, or weigh in on what’s there.',
		'<strong>' . m_link( 'Share the media', '/media' ) . '</strong> Songs and videos made by the community.',
		'<strong>' . m_link( 'Support the Foundation', 'https://vicfoundation.com/#donate' ) . '</strong> Donations go through VIC Foundation, not through a token.',
	), 'rows' ), 'panel' );
}

function hero_page_dao(): string {
	return m_head( 'How HERO votes work', 'Anyone in the community can suggest an idea and vote on it. Votes guide the team. They don’t move money.', 's2 g1 z1 g1', 'vote' )
	. m_band( m_list( array(
		'<strong>Sign in</strong> Voting needs an account, so one person can’t vote a hundred times.',
		'<strong>Link one wallet</strong> You sign a message to prove the wallet is yours. It moves nothing and costs nothing. <em>Watch for: the wallet you pick. Once it’s linked to your account, it stays linked.</em>',
		'<strong>Read the idea</strong> Each proposal says what it’s for, which network it belongs to and when voting ends.',
		'<strong>Vote</strong> One account and one wallet get one vote, however much HERO you hold.',
	), 'steps', true ) )
	. m_split( 'What a vote can’t do', '', m_list( array(
		'<strong>Spend money</strong> No vote can touch the treasury.',
		'<strong>Change a contract</strong> Nothing runs by itself when a vote passes.',
		'<strong>Pass your vote on</strong> You can’t hand your vote to someone else.',
	), 'rows' ) . m_p( 'If that ever changes, it’ll need a separate audit first.' ), 'panel' )
	. m_split( 'See for yourself', 'The app lists every proposal and how it went.', m_block( 'hero/app-button', array( 'path' => '/dao/proposals', 'label' => 'See the proposals' ) ) . m_block( 'hero/app-button', array( 'path' => '/dao/treasury', 'label' => 'See the treasury page' ) ) );
}

function hero_page_bots(): string {
	return m_head( 'ABLE Bots', 'Automated trading for HERO and VETS, and an honest look at what can go wrong.', 'k3 t1 s1', 'bot' )
	. m_split( 'What they’re built to do', '', m_list( array(
		'<strong>Arbitrage</strong> When the same token has two prices in two pools, buy the cheap one and sell the dear one.',
		'<strong>Market making</strong> Keep offers to buy and sell on both sides of the price, so other people can trade.',
	), 'rows' ), 'panel' )
	. m_split( 'What can go wrong', '', m_list( array(
		'<strong>Fees</strong> HERO’s own fee, the pool fee and gas all come out first. A small price gap often isn’t worth taking.',
		'<strong>Speed</strong> Other bots see the same gap. Second place usually pays gas for nothing.',
		'<strong>Thin pools</strong> A bot’s own trade can wipe out the gap it was chasing.',
	), 'rows' ) )
	. m_split( 'Why there are no numbers here', '', m_p( 'Profit figures belong here only when they come from the bots’ own trades, with links anyone can check. Until then, this page stays blank on purpose.' ) . m_p( 'If someone offers you a share in these bots, or a guaranteed return from them, treat it as a scam.', 'warning' ), 'panel' );
}

function hero_page_giveaways(): string {
	return m_head( 'Giveaways', 'There isn’t one running right now.', 'g1 s1 g1 t1', 'gift' )
	. m_split( 'What a real one will show', 'When HERO runs a giveaway, it’ll be on this page with all four of these.', m_list( array(
		'<strong>The prize</strong> What it is, how many, and where it’s held.',
		'<strong>The dates</strong> When it opens, when it closes, and when the draw is.',
		'<strong>The draw</strong> How winners are picked, in a way you can check yourself.',
		'<strong>The payout</strong> A link to the transaction that paid each winner.',
	), 'rows' ), 'panel' )
	. m_split( 'What it won’t ask for', '', m_p( 'You’ll never be asked to send coins to enter, share your recovery phrase, or approve a contract to claim a prize. Anyone asking for those is running a scam, whatever name they use.', 'warning' ) . m_p( 'News goes out on ' . m_link( 'the official channels', '/community-hub' ) . ' first.' ) );
}

function hero_page_rewards(): string {
	return m_head( 'Holder rewards', 'No payout is scheduled right now.', 'g4 z1 k1', 'award' )
	. m_split( 'What holding does today', '', m_list( array(
		'<strong>Sets your rank</strong> HERO Cards carry a rank from Private to General, based on how much HERO your wallet holds.',
		'<strong>Lowers the Base sell fee over time</strong> On Base, the fee to sell falls during a wallet’s first 90 days.',
		'<strong>Opens the pools</strong> You can pair HERO with another token and earn a share of trading fees. ' . m_link( 'Boot Camp', '/bootcamp' ) . ' explains the risks.',
	), 'rows' ), 'panel' )
	. m_split( 'Staking HERO', 'HERO in, DAI out. New stakes are paused while contract keys are rotated.', m_p( 'If you’re already staked, you can still leave with no penalty: you get your DAI and all of your HERO back.' ) . m_buttons( array( array( 'Open staking', '/stake/dai' ) ) ) )
	. m_split( 'If a payout is announced', '', m_p( 'This page will show the amount, the date, who qualifies, and a link to every payment on the blockchain. A list of winners with no transactions behind it isn’t proof of anything.' ), 'panel' )
	. m_block( 'hero/ranks' );
}

/** The legal text is carried over word for word from the old page. Change it only with whoever approves the terms. */
function hero_page_disclaimer(): string {
	return m_head( 'HERO Dapp Beta Disclaimer', 'HERO Dapp is currently in public beta. By using this application, you acknowledge and accept the following terms and risk disclosures.', 'k2 s1 k1', 'scroll-text' )
	. m_band(
		m_block( 'paragraph', array( 'className' => 'lang-note' ), '<p class="lang-note">The legal text below is in English only, because that is the version that counts.</p>' )
		. m_block( 'group', array( 'className' => 'notranslate' ), '<div class="wp-block-group notranslate">' . rtrim(
			m_h( '1. Beta Software Notice', 3 )
			. m_p( 'HERO Dapp is beta software under active development. Features may be incomplete, subject to change, or temporarily unavailable. The interface, smart contract integrations, and underlying protocols may contain bugs or vulnerabilities that have not yet been identified. Use at your own risk.' )
			. m_h( '2. Financial Risk Disclosure', 3 )
			. m_p( 'Cryptocurrency and DeFi investments carry substantial risk of loss. Token prices are highly volatile. Past performance is not indicative of future results. HERO Dapp does not provide financial, investment, legal, or tax advice. Nothing on this platform constitutes a solicitation or offer to buy or sell any security. Always do your own research (DYOR) and consult a qualified financial advisor before making investment decisions.' )
			. m_h( '3. Smart Contract Risk', 3 )
			. m_p( 'All DeFi interactions involve smart contract risk. While HERO token smart contracts have been audited, no audit guarantees the absence of vulnerabilities. Interactions with third-party protocols (PulseX, 9inch, Emit Farm, RhinoFi, TruFarms, Aerodrome) are subject to those protocols\' own risks and terms. HERO Dapp is not responsible for losses arising from third-party protocol failures.' )
			. m_h( '4. Wallet Security', 3 )
			. m_p( 'You are solely responsible for the security of your wallet and private keys. HERO Dapp never stores, transmits, or has access to your private keys or seed phrases. Never share your seed phrase with anyone. Use a hardware wallet for large holdings. Always verify transaction details before signing. Be aware of phishing sites — the official domain is <strong>www.herobase.io</strong>.' )
			. m_h( '5. Regulatory Compliance', 3 )
			. m_p( 'HERO Dapp is not available to residents of jurisdictions where cryptocurrency trading or DeFi activities are prohibited or restricted by law. Users are solely responsible for compliance with applicable laws and regulations in their jurisdiction. The VIC Foundation is a registered 501(c)(3) nonprofit organization. HERO and VETS tokens are utility tokens and are not registered securities.' )
			. m_h( '6. Limitation of Liability', 3 )
			. m_p( 'TO THE MAXIMUM EXTENT PERMITTED BY LAW, HERO DAPP, THE VIC FOUNDATION, AND THEIR CONTRIBUTORS SHALL NOT BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES ARISING FROM YOUR USE OF THIS APPLICATION. THIS INCLUDES BUT IS NOT LIMITED TO LOSS OF FUNDS, LOSS OF DATA, OR LOSS OF PROFITS.' )
			. m_p( 'By using HERO Dapp, you confirm that you have read, understood, and agree to this disclaimer.' )
			. m_p( 'Last updated: April 2026 · VIC Foundation 501(c)(3) · HERO Dapp Beta v1.0' )
		) . '</div>' )
	);
}

/** Each page's starting content is also a pattern, so a section can be pulled back in from the block inserter. */
add_action( 'init', function () {
	if ( ! is_admin() && ! ( defined( 'REST_REQUEST' ) && REST_REQUEST ) && ! wp_is_serving_rest_request() ) {
		return;
	}
	register_block_pattern_category( 'hero', array( 'label' => 'HERO pages' ) );
	foreach ( hero_pages() as $path => $page ) {
		register_block_pattern( 'herobase/page-' . ( trim( $path, '/' ) ?: 'home' ), array( 'title' => $page['title'], 'categories' => array( 'hero' ), 'content' => hero_page_content( $path ), 'postTypes' => array( 'page' ) ) );
	}
}, 20 );
