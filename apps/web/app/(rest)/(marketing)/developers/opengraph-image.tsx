import { developerToolsPage } from '@/src/lib/developerPages';
import { pageCardAlt, socialCardContentType, socialCardSize } from '@/src/lib/social/cards';
import { pageCardImage } from '@/src/lib/social/SocialCard';

export const alt = pageCardAlt(developerToolsPage);
export const size = socialCardSize;
export const contentType = socialCardContentType;
export default function Image() { return pageCardImage(developerToolsPage); }
