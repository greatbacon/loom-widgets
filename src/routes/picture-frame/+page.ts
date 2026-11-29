import type { PageLoad } from './$types';

export const load: PageLoad = ({ data }): typeof data & App.PageData => ({
	...data,
	title: 'Picture Frame'
});
