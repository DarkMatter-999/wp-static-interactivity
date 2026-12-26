import { __, _n, sprintf } from '@wordpress/i18n';
import { emit, whenDocumentReady } from './lib/hooks';

interface Comment {
	id: number;
	post_id: number;
	author_name: string;
	author_email: string;
	content: string;
	created_at: string;
	status: string;
}

class CommentsIsland extends HTMLElement {
	private postId: string;
	private wrapper: HTMLElement;
	private config: any;
	private commentList: HTMLElement | null = null;
	private itemTemplate: HTMLElement | null = null;
	private page = 0;
	private perPage: number;
	private totalComments = 0;
	private isLoadingMore = false;
	private loadMoreBtn: HTMLButtonElement | null = null;

	private dmSiCommentTemplate(): string {
		return ( window as any ).dmSiCommentTemplate || '';
	}

	constructor() {
		super();
		this.postId = this.getAttribute( 'post-id' ) || '';
		this.wrapper = this.querySelector(
			'.supabase-comments-wrapper'
		) as HTMLElement;
		this.config = ( window as any ).dmSISettings || {};
		this.perPage = parseInt( this.config.per_page, 10 ) || 10;
	}

	async connectedCallback() {
		await whenDocumentReady();

		if (
			! this.config.supabase_url ||
			! this.config.supabase_anon_key ||
			! this.postId
		) {
			return;
		}

		await this.fetchAndRender();
	}

	async fetchAndRender() {
		if (
			emit( this, 'comments:loading', { container: this.wrapper }, true )
		) {
			this.wrapper.innerHTML = `<p>${ __(
				'Loading comments…',
				'dm-static-interactivity'
			) }</p>`;
		}

		try {
			const start = this.page * this.perPage;
			const end = start + this.perPage - 1;

			const endpoint = `${ this.config.supabase_url }/rest/v1/comments?post_id=eq.${ this.postId }&status=eq.approved&order=created_at.asc`;
			const response = await fetch( endpoint, {
				headers: {
					apikey: this.config.supabase_anon_key,
					Authorization: `Bearer ${ this.config.supabase_anon_key }`,
					'Range-Unit': 'items',
					Range: `${ start }-${ end }`,
					Prefer: 'count=exact',
				},
			} );

			if ( ! response.ok ) {
				throw new Error(
					__( 'Failed to fetch comments', 'dm-static-interactivity' )
				);
			}

			const contentRange = response.headers.get( 'Content-Range' );
			if ( contentRange ) {
				const match = contentRange.match( /\/(\d+)$/ );
				if ( match ) {
					this.totalComments = parseInt( match[ 1 ], 10 );
				}
			}

			const comments: Comment[] = await response.json();
			await this.render( comments, true );
		} catch ( error ) {
			const message = __(
				'Unable to load comments.',
				'dm-static-interactivity'
			);
			const container = this.wrapper;
			if (
				emit( this, 'comments:error', { message, container }, true )
			) {
				this.wrapper.innerHTML = `<p>${ message }</p>`;
			}
		}
	}

	async loadMore() {
		if ( this.isLoadingMore ) {
			return;
		}
		this.isLoadingMore = true;

		if ( this.loadMoreBtn ) {
			this.loadMoreBtn.disabled = true;
			this.loadMoreBtn.textContent = __(
				'Loading…',
				'dm-static-interactivity'
			);
		}

		this.page++;

		try {
			const start = this.page * this.perPage;
			const end = start + this.perPage - 1;

			const endpoint = `${ this.config.supabase_url }/rest/v1/comments?post_id=eq.${ this.postId }&status=eq.approved&order=created_at.asc`;
			const response = await fetch( endpoint, {
				headers: {
					apikey: this.config.supabase_anon_key,
					Authorization: `Bearer ${ this.config.supabase_anon_key }`,
					'Range-Unit': 'items',
					Range: `${ start }-${ end }`,
					Prefer: 'count=exact',
				},
			} );

			if ( ! response.ok ) {
				throw new Error(
					__( 'Failed to fetch comments', 'dm-static-interactivity' )
				);
			}

			const contentRange = response.headers.get( 'Content-Range' );
			if ( contentRange ) {
				const match = contentRange.match( /\/(\d+)$/ );
				if ( match ) {
					this.totalComments = parseInt( match[ 1 ], 10 );
				}
			}

			const comments: Comment[] = await response.json();
			await this.appendComments( comments );
		} catch ( error ) {
			this.page--;
		} finally {
			this.isLoadingMore = false;
		}
	}

	private async appendComments( comments: Comment[] ) {
		if ( ! this.commentList || ! this.itemTemplate ) {
			return;
		}

		for ( const comment of comments ) {
			const clone = await this.createCommentElement( comment );
			this.commentList.appendChild( clone );
		}

		this.updateLoadMoreButton();
		this.announceRender( comments );
	}

	private async createCommentElement(
		comment: Comment
	): Promise< HTMLElement > {
		const clone = this.itemTemplate.cloneNode( true ) as HTMLElement;

		const avatar = clone.querySelector( '.wp-block-avatar img' );
		if ( avatar ) {
			const emailHash = await this.hashEmail( comment.author_email );
			(
				avatar as HTMLImageElement
			 ).src = `https://www.gravatar.com/avatar/${ emailHash }?d=mp&s=50&r=g`;
			( avatar as HTMLImageElement ).srcset = '';
			( avatar as HTMLImageElement ).alt = comment.author_name;
		}

		const authorName = clone.querySelector(
			'.wp-block-comment-author-name'
		);
		if ( authorName ) {
			authorName.textContent = comment.author_name;
		}

		const dateEl = clone.querySelector( '.wp-block-comment-date time' );
		if ( dateEl ) {
			const date = new Date( comment.created_at );
			const dateStr = date.toLocaleDateString( undefined, {
				year: 'numeric',
				month: 'long',
				day: 'numeric',
			} );
			dateEl.setAttribute( 'datetime', date.toISOString() );
			dateEl.textContent = dateStr;
		}

		const contentEl = clone.querySelector( '.wp-block-comment-content' );
		if ( contentEl ) {
			contentEl.innerHTML = `<p>${ this.escapeHTML(
				comment.content
			).replace( /\n/g, '<br>' ) }</p>`;
		}

		const editLinks = clone.querySelectorAll(
			'.wp-block-comment-edit-link, .wp-block-comment-reply-link'
		);
		editLinks.forEach(
			( el ) => ( ( el as HTMLElement ).style.display = 'none' )
		);

		emit( this, 'comments:item', { item: clone, comment } );

		return clone;
	}

	private announceRender( comments: Comment[] ) {
		emit( this, 'comments:render', {
			comments,
			total: this.totalComments,
			container: this.wrapper,
		} );
	}

	private updateCommentsCount() {
		const countTitle = this.wrapper.querySelector(
			'.wp-block-comments-title'
		);
		if ( countTitle ) {
			countTitle.textContent = sprintf(
				/* translators: %d: number of comments */
				_n(
					'%d Comment',
					'%d Comments',
					this.totalComments,
					'dm-static-interactivity'
				),
				this.totalComments
			);
		}
	}

	private updateLoadMoreButton() {
		const shown = ( this.page + 1 ) * this.perPage;
		if ( shown >= this.totalComments ) {
			if ( this.loadMoreBtn ) {
				this.loadMoreBtn.remove();
				this.loadMoreBtn = null;
			}
			return;
		}

		if ( this.loadMoreBtn ) {
			this.loadMoreBtn.disabled = false;
			this.loadMoreBtn.textContent = sprintf(
				/* translators: %d: remaining comment count */
				__( 'Load more (%d)', 'dm-static-interactivity' ),
				this.totalComments - shown
			);
		}
	}

	async submitComment( e: Event ) {
		e.preventDefault();
		const form = e.target as HTMLFormElement;
		const submitBtn = form.querySelector(
			'#submit, button[type="submit"]'
		) as HTMLButtonElement | HTMLInputElement | null;
		const msgEl = form.querySelector(
			'.comment-submit-msg'
		) as HTMLElement;

		if ( submitBtn ) {
			( submitBtn as HTMLButtonElement ).disabled = true;
			submitBtn.value = __( 'Submitting…', 'dm-static-interactivity' );
		}

		const data = {
			post_id: parseInt( this.postId, 10 ),
			author_name:
				( form.querySelector( '[name="author"]' ) as HTMLInputElement )
					?.value || '',
			author_email:
				( form.querySelector( '[name="email"]' ) as HTMLInputElement )
					?.value || '',
			content:
				(
					form.querySelector(
						'[name="comment"]'
					) as HTMLTextAreaElement
				 )?.value ||
				(
					form.querySelector(
						'[name="content"]'
					) as HTMLTextAreaElement
				 )?.value ||
				'',
			status: 'pending',
		};

		try {
			const response = await fetch(
				`${ this.config.supabase_url }/rest/v1/comments`,
				{
					method: 'POST',
					headers: {
						apikey: this.config.supabase_anon_key,
						Authorization: `Bearer ${ this.config.supabase_anon_key }`,
						'Content-Type': 'application/json',
						Prefer: 'return=minimal',
					},
					body: JSON.stringify( data ),
				}
			);

			if ( ! response.ok ) {
				throw new Error(
					__( 'Failed to submit comment', 'dm-static-interactivity' )
				);
			}

			form.reset();
			if ( msgEl ) {
				msgEl.textContent = __(
					'Your comment has been submitted and is awaiting moderation.',
					'dm-static-interactivity'
				);
				msgEl.className = 'comment-submit-msg comment-submit-success';
			}
		} catch ( error ) {
			if ( msgEl ) {
				msgEl.textContent = __(
					'Failed to submit comment. Please try again.',
					'dm-static-interactivity'
				);
				msgEl.className = 'comment-submit-msg comment-submit-error';
			}
		} finally {
			if ( submitBtn ) {
				( submitBtn as HTMLButtonElement ).disabled = false;
				submitBtn.value = __(
					'Post Comment',
					'dm-static-interactivity'
				);
			}
		}
	}

	async hashEmail( email: string ): Promise< string > {
		if ( ! email || ! window.crypto?.subtle ) {
			return '';
		}
		const encoder = new TextEncoder();
		const data = encoder.encode( email.trim().toLowerCase() );
		const hashBuffer = await crypto.subtle.digest( 'SHA-256', data );
		const hashArray = Array.from( new Uint8Array( hashBuffer ) );
		return hashArray
			.map( ( b ) => b.toString( 16 ).padStart( 2, '0' ) )
			.join( '' );
	}

	escapeHTML( str: string ): string {
		if ( ! str ) {
			return '';
		}
		const div = document.createElement( 'div' );
		div.textContent = str;
		return div.innerHTML;
	}

	async render( comments: Comment[] ) {
		const html = this.dmSiCommentTemplate();
		if ( ! html ) {
			return;
		}

		const wrapper = document.createDocumentFragment();
		const div = document.createElement( 'div' );
		div.innerHTML = html;
		while ( div.firstChild ) {
			wrapper.appendChild( div.firstChild );
		}
		const commentList = wrapper.querySelector(
			'.wp-block-comment-template'
		) as HTMLElement;
		const itemTemplate = commentList?.children[ 0 ] as HTMLElement;

		this.commentList = commentList;
		this.itemTemplate = itemTemplate;

		const countTitle = wrapper.querySelector( '.wp-block-comments-title' );
		if ( countTitle ) {
			countTitle.textContent = sprintf(
				/* translators: %d: number of comments */
				_n(
					'%d Comment',
					'%d Comments',
					this.totalComments,
					'dm-static-interactivity'
				),
				this.totalComments
			);
		}

		if ( commentList ) {
			commentList.innerHTML = '';

			if ( comments.length > 0 && itemTemplate ) {
				for ( const comment of comments ) {
					const clone = await this.createCommentElement( comment );
					commentList.appendChild( clone );
				}
			}
		}

		const existingForm = this.wrapper.querySelector( '#respond' );
		if ( existingForm ) {
			existingForm.remove();
		}

		this.wrapper.innerHTML = '';
		this.wrapper.appendChild( wrapper );

		this.renderLoadMoreButton();

		const form = this.wrapper.querySelector(
			'#respond form, .comment-form'
		);
		if ( form ) {
			form.removeAttribute( 'action' );
			const nonceFields = form.querySelectorAll(
				'input[name="_wp_unfiltered_html_comment"], input[name="_ajax_nonce"], input[name="_wp_nonce"]'
			);
			nonceFields.forEach( ( el ) => el.remove() );

			form.addEventListener( 'submit', this.submitComment.bind( this ) );
		}

		this.announceRender( comments );
	}

	private renderLoadMoreButton() {
		const shown = ( this.page + 1 ) * this.perPage;
		if ( shown >= this.totalComments ) {
			return;
		}

		this.loadMoreBtn = document.createElement( 'button' );
		this.loadMoreBtn.textContent = sprintf(
			/* translators: %d: remaining comment count */
			__( 'Load more (%d)', 'dm-static-interactivity' ),
			this.totalComments - shown
		);
		this.loadMoreBtn.className = 'wp-element-button';
		this.loadMoreBtn.style.cssText = 'display:block;margin:1rem auto 0';

		this.loadMoreBtn.addEventListener(
			'click',
			this.loadMore.bind( this )
		);

		this.wrapper.appendChild( this.loadMoreBtn );
	}
}

customElements.define( 'dmsi-comments', CommentsIsland );
