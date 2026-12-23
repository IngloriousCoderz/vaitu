import { Avatar } from "@inglorious/ui/avatar"

export const ProfileAvatar = {
  /** @param {{ name?: string | null, src?: string | null, size?: import("@inglorious/ui/avatar").AvatarProps["size"], alt?: string | null }} props */
  render({ name, src, size = "md", alt = name }) {
    return Avatar.render({
      src: src || "",
      alt: alt ?? "",
      name: name ?? undefined,
      size,
      backgroundColor: "linear-gradient(135deg, #6b7a5e, #24402f)",
      textColor: "#fffdf7",
    })
  },
}
