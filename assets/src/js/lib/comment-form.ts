// Nothing is saved in the browser and Supabase has no column for a website.
const UNSAVED = '.comment-form-url, .comment-form-cookies-consent';

/**
 * Takes out of the comment form what would be thrown away.
 * @param form
 */
export function removeUnsavedFields( form: Element ): void {
	form.querySelectorAll( UNSAVED ).forEach( ( field ) => field.remove() );
}
