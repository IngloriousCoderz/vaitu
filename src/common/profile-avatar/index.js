import { Avatar } from "@inglorious/ui/avatar"

export const ProfileAvatar = {
  /** @param {{ name?: string | null, src?: string | null, size?: import("@inglorious/ui/avatar").AvatarProps["size"], alt?: string | null, onRemove?: () => void, removeLabel?: string, isRemoveDisabled?: boolean }} props `onRemove` puts an × on the picture. */
  render({ name, src, size = "md", alt = name, ...removal }) {
    return Avatar.render({
      src: src || "",
      alt: alt ?? "",
      name: name ?? undefined,
      size,
      ...removal,
      backgroundColor: "linear-gradient(135deg, #6b7a5e, #24402f)",
      textColor: "#fffdf7",
    })
  },
}
