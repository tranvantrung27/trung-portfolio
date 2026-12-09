const linkLabels = {
  demo: ['Xem demo', 'View demo'],
  github: ['Xem mã nguồn trên GitHub', 'View source on GitHub'],
  website: ['Xem website', 'Visit website'],
  report: ['Đọc báo cáo dự án', 'Read the project report'],
};

export function getProjectPageHref(slug) {
  return `./projects/?${new URLSearchParams({ project: slug })}`;
}

export function findProject(projects, search) {
  const slug = new URLSearchParams(search).get('project');
  return projects.find(project => project.slug === slug);
}

export function getProjectLinks(links = {}, language = 'vi') {
  return Object.entries(links).flatMap(([type, value]) => {
    if (!Object.hasOwn(linkLabels, type)) return [];

    let url;
    try {
      url = new URL(value);
    } catch {
      return [];
    }
    if (!['https:', 'http:'].includes(url.protocol)) return [];

    return [{ label: linkLabels[type][language === 'en' ? 1 : 0], href: url.href }];
  });
}
