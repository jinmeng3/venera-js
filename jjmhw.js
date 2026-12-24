class Jjmhw extends ComicSource {
  name = "漫小肆韓漫";
  key = "jjmhw";
  version = "1.0.8";
  minAppVersion = "1.0.0";
  url = "https://raw.githubusercontent.com/jinmeng3/venera-js/main/jjmhw.js";
  baseUrl = "https://www.jjmhw9.top";
  userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  resolveUrl(value) {
    const path = value?.trim();
    if (!path) return "";
    const colon = path.indexOf(":");
    const firstSlash = path.indexOf("/");
    if (colon > 0 && (firstSlash < 0 || colon < firstSlash)) return path;
    const scheme = this.baseUrl.slice(0, this.baseUrl.indexOf(":") + 1);
    if (path.startsWith("//")) return `${scheme}${path}`;
    const authorityEnd = this.baseUrl.indexOf("/", this.baseUrl.indexOf("://") + 3);
    const origin = authorityEnd < 0 ? this.baseUrl : this.baseUrl.slice(0, authorityEnd);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    return path.startsWith("/") ? `${origin}${path}` : `${base}/${path}`;
  }

  parseComic(element) {
    const link = element.querySelector(".mh-item-detali .title a")
      || (element.attributes.href?.includes("/book/") ? element : null)
      || element.querySelector('a[href*="/book/"]');
    if (!link) throw new Error("漫画卡片缺少详情链接。");
    const id = link.attributes.href.trim().match(/\/book\/([^/?#]+)/)?.[1];
    if (!id) throw new Error("漫画卡片的详情链接无效。");
    const image = element.querySelector(".mh-cover img") || element.querySelector("img[data-original]") || element.querySelector("img[src]");
    const title = link.attributes.title?.trim() || link.text.trim() || element.querySelector(".manga-list-2-title")?.text.trim() || image?.attributes.alt?.trim() || "";
    if (!title) throw new Error("漫画卡片缺少标题。");
    const coverNode = element.querySelector(".mh-cover");
    const cover = coverNode?.attributes.style?.match(/url\(["']?(.*?)["']?\)/)?.[1] || image?.attributes["data-original"] || image?.attributes.src || "";
    return {
      id,
      title,
      cover: this.resolveUrl(cover),
      description: element.querySelector(".chapter")?.text.trim() || "",
    };
  }

  explore = [
    {
      title: "漫小肆韓漫",
      type: "singlePageWithMultiPart",
      load: async () => {
        const response = await Network.get(this.baseUrl + "/", {
          "User-Agent": this.userAgent,
          Referer: this.baseUrl + "/",
        });
        if (response.status !== 200) throw new Error(`漫小肆韓漫：首页请求失败（HTTP ${response.status}）。`);
        const document = new HtmlDocument(response.body);
        try {
          const desktopItems = document.querySelectorAll(".mh-item");
          const mobileItems = document.querySelectorAll(".manga-list li").filter((item) => item.querySelector('a[href*="/book/"]'));
          const bookLinks = document.querySelectorAll('a[href*="/book/"]');
          const groups = [
            [".mh-item", desktopItems],
            [".manga-list li", mobileItems],
            ["/book/链接", bookLinks],
          ];
          const parseErrors = [];
          let comics = [];
          for (const [label, items] of groups) {
            const seen = new Set();
            const parsed = [];
            items.forEach((item, index) => {
              try {
                const comic = this.parseComic(item);
                if (!seen.has(comic.id)) {
                  seen.add(comic.id);
                  parsed.push(comic);
                }
              } catch (error) {
                if (parseErrors.length < 5) parseErrors.push(`${label} #${index + 1}: ${error?.message || String(error)}`);
              }
            });
            if (parsed.length) {
              comics = parsed;
              break;
            }
          }
          if (!comics.length) {
            const title = document.querySelector("title")?.text.trim() || "(无标题)";
            const preview = document.querySelector("body")?.text.trim().slice(0, 100) || "(空页面)";
            throw new Error(`漫小肆韓漫：首页没有可识别的漫画列表（HTTP ${response.status}，标题：${title}，卡片数：.mh-item=${desktopItems.length}、.manga-list li=${mobileItems.length}、/book/链接=${bookLinks.length}，响应字符数：${response.body.length}，解析错误：${parseErrors.join("；") || "无"}，页面内容：${preview}）。`);
          }
          return { 最近更新: comics };
        } finally {
          document.dispose();
        }
      },
    },
  ];

  category = {
    title: "漫小肆韓漫",
    parts: [
      {
        name: "题材",
        type: "fixed",
        categories: ["全部", "青春", "性感", "长腿", "多人", "御姐", "巨乳", "新婚", "媳妇", "暧昧", "清纯", "调教", "少妇", "风骚", "同居", "淫乱", "好友", "女神", "诱惑", "偷情", "出轨", "正妹", "家教"],
        itemType: "category",
        categoryParams: ["全部", "青春", "性感", "长腿", "多人", "御姐", "巨乳", "新婚", "媳妇", "暧昧", "清纯", "调教", "少妇", "风骚", "同居", "淫乱", "好友", "女神", "诱惑", "偷情", "出轨", "正妹", "家教"],
      },
    ],
  };

  categoryComics = {
    load: async (category, param, options, page) => {
      const regions = { all: "-1", korea: "1", japan: "2", taiwan: "3" };
      const progress = { all: "-1", ongoing: "0", completed: "1" };
      const area = regions[options[0]] || "-1";
      const end = progress[options[1]] || "-1";
      const url = `${this.baseUrl}/booklist?tag=${encodeURIComponent(param)}&area=${area}&end=${end}&page=${page}`;
      const response = await Network.get(url, {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
      });
      if (response.status !== 200) throw new Error(`漫小肆韓漫：分类列表请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const comics = document.querySelectorAll(".mh-item").map((item) => {
          try { return this.parseComic(item); } catch (_) { return null; }
        }).filter(Boolean);
        const pages = document.querySelectorAll('a[href*="page="]')
          .map((link) => Number(link.attributes.href.match(/[?&]page=(\d+)/)?.[1] || 0))
          .filter((value) => value > 0);
        return { comics, maxPage: pages.length ? Math.max(...pages) : page };
      } finally {
        document.dispose();
      }
    },
    optionList: [
      { options: ["all-全部", "korea-韩国", "japan-日本", "taiwan-台湾"] },
      { options: ["all-全部", "ongoing-连载", "completed-完结"] },
    ],
  };

  search = {
    load: async (keyword, options, page) => {
      const url = `${this.baseUrl}/search?keyword=${encodeURIComponent(keyword)}&page=${page}`;
      const response = await Network.get(url, {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
      });
      if (response.status !== 200) throw new Error(`漫小肆韓漫：搜索失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const comics = document.querySelectorAll(".mh-item").map((item) => {
          try { return this.parseComic(item); } catch (_) { return null; }
        }).filter(Boolean);
        const pageLinks = document.querySelectorAll('a[href*="page="]');
        const pages = pageLinks.map((link) => Number(link.attributes.href.match(/[?&]page=(\d+)/)?.[1] || 0)).filter(Number.isFinite);
        return { comics, maxPage: pages.length ? Math.max(...pages) : page };
      } finally {
        document.dispose();
      }
    },
    optionList: [],
  };

  comic = {
    loadInfo: async (id) => {
      const response = await Network.get(`${this.baseUrl}/book/${encodeURIComponent(id)}`, {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
      });
      if (response.status !== 200) throw new Error(`漫小肆韓漫：详情页请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const info = document.querySelector(".banner_detail_form .info");
        const title = info?.querySelector("h1")?.text.trim();
        if (!title) throw new Error("漫小肆韓漫：详情页未找到漫画标题。");
        const cover = document.querySelector(".banner_detail_form .cover img")?.attributes.src || "";
        const subtitles = info.querySelectorAll(".subtitle").map((node) => node.text.trim());
        const author = subtitles.find((text) => text.startsWith("作者："))?.replace(/^作者：/, "") || "";
        const description = info.querySelector(".content")?.text.trim() || "";
        const tags = info.querySelectorAll('p.tip a[href*="tag="]').map((node) => node.text.trim()).filter(Boolean);
        const chapters = new Map();
        document.querySelectorAll("#detail-list-select a[href^='/chapter/']").forEach((node) => {
          const chapterId = node.attributes.href.match(/\/chapter\/([^/?#]+)/)?.[1];
          if (chapterId) chapters.set(chapterId, node.text.trim());
        });
        if (!chapters.size) throw new Error("漫小肆韓漫：详情页未找到章节目录。");
        const updateTime = info.querySelectorAll(".tip .block").map((node) => node.text.trim()).find((text) => /\d{4}-\d{2}-\d{2}/.test(text))?.match(/\d{4}-\d{2}-\d{2}/)?.[0] || "";
        return new ComicDetails({
          title,
          cover: this.resolveUrl(cover),
          description,
          tags: { 作者: author ? [author] : [], 标签: tags },
          chapters,
          updateTime,
          url: `${this.baseUrl}/book/${encodeURIComponent(id)}`,
        });
      } finally {
        document.dispose();
      }
    },

    loadEp: async (comicId, epId) => {
      const response = await Network.get(`${this.baseUrl}/chapter/${encodeURIComponent(epId)}`, {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
      });
      if (response.status !== 200) throw new Error(`漫小肆韓漫：章节请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const images = document.querySelectorAll(".comicpage img").map((image) => {
          const url = image.attributes["data-original"] || image.attributes.src;
          return this.resolveUrl(url);
        }).filter(Boolean);
        if (!images.length) throw new Error("漫小肆韓漫：章节没有找到正文图片。");
        return { images };
      } finally {
        document.dispose();
      }
    },

    onImageLoad: (url) => ({
      url,
      headers: {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
      },
    }),

    link: {
      domains: ["jjmhw9.top"],
      linkToId: (url) => url.match(/\/book\/([^/?#]+)/)?.[1] || null,
    },
  };
}
