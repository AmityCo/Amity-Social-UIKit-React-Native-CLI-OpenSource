import { useCallback, useState } from 'react';
import type { IComment } from '../../../features/comment/components/PostComment/CommentListItem/CommentListItem';
import EditCommentModal from './index';

export type RequestCommentEdit = (
  comment: IComment,
  onDone: (editText: string) => void
) => void;

type EditingComment = {
  comment: IComment;
  onDone: (editText: string) => void;
};

/**
 * One edit screen for a whole comment list, rendered outside its FlatList.
 *
 * A Modal inside a list row is dismissed on Android when the row's native
 * view is clipped: the keyboard shrinks the list, a low row leaves the
 * visible area, and the edit screen closes with the keyboard, then reopens
 * without focus. Rows call `requestEdit` instead of owning a Modal.
 */
export function useEditCommentModal() {
  const [editing, setEditing] = useState<EditingComment | null>(null);

  const requestEdit = useCallback<RequestCommentEdit>(
    (comment, onDone) => setEditing({ comment, onDone }),
    []
  );
  const close = useCallback(() => setEditing(null), []);

  // Mounted only while open, keyed by comment, so mention state from one
  // edit never leaks into the next.
  const editCommentModal = editing ? (
    <EditCommentModal
      key={editing.comment.commentId}
      visible
      commentDetail={editing.comment}
      onFinishEdit={(editText) => {
        editing.onDone(editText);
        setEditing(null);
      }}
      onClose={close}
    />
  ) : null;

  return { requestEdit, editCommentModal };
}
