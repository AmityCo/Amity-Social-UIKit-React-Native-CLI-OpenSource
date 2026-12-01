import { FlatList, View } from 'react-native';
import { FC, useState, useRef, memo, useEffect, useCallback } from 'react';
import { UserInterface, IMentionPosition } from '../../../../../core/types';
import { CommentRepository } from '@amityco/ts-sdk-react-native';
import CommentListItem from './CommentListItem/CommentListItem';
import { deleteCommentById } from '../../../../../core/legacy/comment';
import { ComponentID, PageID } from '../../../../enums';
import { useAmityComponent } from '../../../../hooks';
import ContentLoader, { Circle, Rect } from 'react-content-loader/native';
import { isAmityAd } from '../../../../hooks/useCustomRankingGlobalFeed';
import CommentAdComponent from '../../../../components/CommentAdComponent/CommentAdComponent';
import { usePaginatorApi } from '../../../../hooks/usePaginator';
import { useCommentAdImpression } from '../../../../hooks/useCommentAdImpression';
import { isPendingComment, isVisibleComment } from '../../../../utils';
import { useEditCommentModal } from '../../../../components/legacy/EditCommentModal/useEditCommentModal';
import { useStyles } from './styles';

export interface IComment {
  commentId: string;
  data: Record<string, any>;
  dataType: string | undefined;
  myReactions: string[];
  reactions: Record<string, number>;
  user: UserInterface | undefined;
  updatedAt: string | undefined;
  editedAt: string | undefined;
  createdAt: string;
  childrenComment: string[];
  referenceId: string;
  mentionees?: string[];
  mentionPosition?: IMentionPosition[];
  childrenNumber: number;
  isPending?: boolean;
}

type AmityPostCommentComponentType = {
  pageId?: PageID;
  postId: string;
  communityId?: string;
  postType: Amity.CommentReferenceType;
  disabledInteraction?: boolean;
  setReplyUserName?: (arg: string) => void;
  setReplyCommentId?: (arg: string) => void;
  ListHeaderComponent?: React.ReactElement;
};

const commentListLimit = 10;

const AmityPostCommentComponent: FC<AmityPostCommentComponentType> = ({
  pageId = PageID.WildCardPage,
  postId,
  communityId,
  postType,
  disabledInteraction,
  setReplyUserName,
  setReplyCommentId,
  ListHeaderComponent,
}) => {
  const componentId = ComponentID.CommentTray;
  const { isExcluded, themeStyles } = useAmityComponent({
    pageId,
    componentId,
  });
  const styles = useStyles();
  const onNextPageRef = useRef<() => void | null>(null);
  const [commentList, setCommentList] = useState<IComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const { handleViewChange } = useCommentAdImpression();
  const { requestEdit, editCommentModal } = useEditCommentModal();

  const { itemWithAds } = usePaginatorApi<IComment>({
    items: commentList,
    isLoading,
    placement: 'comment' as Amity.AdPlacement,
    communityId,
    pageSize: commentListLimit,
    getItemId: (item) => item.commentId,
  });

  useEffect(() => {
    if (!postId) return () => {};
    const unsubComment = CommentRepository.getComments(
      {
        referenceId: postId,
        referenceType: postType,
        limit: commentListLimit,
      },
      ({ loading, data, hasNextPage, onNextPage }) => {
        if (!loading) {
          data &&
            data.length > 0 &&
            queryComment(data.filter(isVisibleComment));
          onNextPageRef.current = hasNextPage ? onNextPage : null;
          setTimeout(() => {
            setIsLoading(false);
          }, 1000);
        }
      }
    );
    return () => {
      setCommentList([]);
      unsubComment();
    };
  }, [postId, postType]);

  const queryComment = (comments: Amity.InternalComment[]) => {
    const formattedCommentList = comments.map((item: Amity.Comment) => {
      const formattedUserObject = {
        userId: item.creator?.userId,
        displayName: item.creator?.displayName,
        avatarFileId: item.creator?.avatarFileId,
        avatarCustomUrl: item.creator?.avatarCustomUrl,
        isBrand: item.creator?.isBrand,
      };

      return {
        targetType: item.targetType,
        // The optimistic comment has an empty targetId until the server
        // confirms it; without the fallback the row's layout would shift.
        targetId: item.targetId || communityId,
        commentId: item.commentId,
        data: item.data as Record<string, any>,
        dataType: item?.dataType || 'text',
        myReactions: item.myReactions as string[],
        reactions: item.reactions as Record<string, number>,
        user: formattedUserObject as UserInterface,
        updatedAt: item.updatedAt,
        editedAt: item.editedAt,
        createdAt: item.createdAt,
        childrenComment: item.children,
        childrenNumber: item.childrenNumber,
        referenceId: item.referenceId,
        mentionPosition: item?.metadata?.mentioned ?? [],
        isPending: isPendingComment(item),
      };
    });
    setCommentList([...formattedCommentList]);
  };

  const onDeleteComment = useCallback(
    async (commentId: string) => {
      const isDeleted = await deleteCommentById(commentId);
      if (isDeleted) {
        const prevCommentList: IComment[] = [...commentList];
        const updatedCommentList: IComment[] = prevCommentList.filter(
          (item) => item.commentId !== commentId
        );
        setCommentList(updatedCommentList);
      }
    },
    [commentList]
  );
  const handleClickReply = useCallback(
    (user: UserInterface, commentId: string) => {
      setReplyUserName(user.displayName);
      setReplyCommentId(commentId);
    },
    [setReplyCommentId, setReplyUserName]
  );

  const renderCommentListItem = useCallback(
    ({ item }) => {
      if (isLoading) {
        return (
          <ContentLoader
            height={100}
            speed={1}
            width={300}
            backgroundColor={themeStyles.colors.baseShade4}
            foregroundColor={themeStyles.colors.baseShade2}
            viewBox="0 0 300 70"
          >
            <Circle cx="24" cy="24" r="12" />
            <Rect x="50" y="12" rx="5" ry="5" width={220} height={50} />
            <Rect x="50" y="74" rx="5" ry="5" width={150} height={8} />
          </ContentLoader>
        );
      }

      if (isAmityAd(item)) {
        return <CommentAdComponent ad={item} pageId={pageId} />;
      }

      // A like or reply on a comment the server hasn't confirmed would fail.
      return (
        <View
          pointerEvents={item.isPending ? 'none' : 'auto'}
          style={item.isPending && styles.pendingComment}
        >
          <CommentListItem
            onDelete={onDeleteComment}
            commentDetail={item}
            onClickReply={handleClickReply}
            postType={postType}
            disabledInteraction={disabledInteraction}
            onRequestEdit={requestEdit}
          />
        </View>
      );
    },
    [
      disabledInteraction,
      handleClickReply,
      isLoading,
      onDeleteComment,
      requestEdit,
      postType,
      themeStyles.colors.baseShade2,
      themeStyles.colors.baseShade4,
      pageId,
      styles.pendingComment,
    ]
  );

  if (isExcluded) return null;
  return (
    <View style={styles.commentListContainer}>
      <FlatList
        ListHeaderComponent={ListHeaderComponent}
        keyboardShouldPersistTaps="handled"
        data={itemWithAds}
        renderItem={renderCommentListItem}
        // Comments key by id alone, so a new comment at the top doesn't
        // remount every row. Ads keep the index: one ad can appear twice.
        keyExtractor={(item, index) =>
          isAmityAd(item) ? `${item.adId}_${index}` : item.commentId
        }
        onEndReachedThreshold={0.8}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 60 }}
        onEndReached={() => {
          onNextPageRef.current && onNextPageRef.current();
        }}
        onViewableItemsChanged={handleViewChange}
      />
      {editCommentModal}
    </View>
  );
};

export default memo(AmityPostCommentComponent);
