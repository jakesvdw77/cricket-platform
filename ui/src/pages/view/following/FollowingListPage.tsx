import { FollowingList } from './FollowingList'

// docs/specs/171: the key-less home of the Following list (a person who holds no players, the Account page, the Home card without a player).
// A person who holds a player sees the same list inside that player's Hub (the Following menu item), which passes its own address as returnTo.
export default function FollowingListPage() {
  return <FollowingList />
}
