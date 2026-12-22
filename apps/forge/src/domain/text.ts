/** Names and sentences people type may end with a full stop, which would double up inside another sentence. */
export const plain = (text: string) => text.replace(/[.\s]+$/, '');
