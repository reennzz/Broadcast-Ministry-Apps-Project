import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Site, TicketStatus } from '@prisma/client';
import { AUTH_ROLES } from '../common/auth-roles';
import { TicketsService } from './tickets.service';

describe('TicketsService', () => {
  const mockPrisma = {
    auth: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    ticket: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  const mockMailer = {
    sendTicketAssignedEmail: jest.fn(),
  };

  let service: TicketsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TicketsService(mockPrisma as never, mockMailer as never);
  });

  it('lists only active ADMIN users as assignees', async () => {
    mockPrisma.auth.findMany.mockResolvedValue([
      { id: 'u1', username: 'admin', role: AUTH_ROLES.ADMIN },
    ]);

    const result = await service.listAssignees();

    expect(mockPrisma.auth.findMany).toHaveBeenCalledWith({
      where: { role: AUTH_ROLES.ADMIN, active: true },
      select: { id: true, username: true, role: true },
      orderBy: { username: 'asc' },
    });
    expect(result).toEqual([
      { id: 'u1', username: 'admin', role: AUTH_ROLES.ADMIN },
    ]);
  });

  it('rejects non-admin assignee when creating a ticket', async () => {
    mockPrisma.auth.findUnique.mockResolvedValue({
      id: 'pic1',
      role: AUTH_ROLES.PIC_BARAT,
      active: true,
    });

    await expect(
      service.create(
        {
          title: 'Kamera 1 bermasalah',
          site: Site.BARAT,
          assigneeId: 'pic1',
        },
        'picbarat',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates a ticket with default UNSOLVED status and formatted code', async () => {
    mockPrisma.auth.findUnique.mockResolvedValue({
      id: 'u1',
      role: AUTH_ROLES.ADMIN,
      active: true,
    });
    mockPrisma.ticket.create.mockResolvedValue({
      id: 't1',
      number: 12,
      title: 'Kabel SDI putus',
      description: 'Perlu ganti kabel di panggung',
      status: TicketStatus.UNSOLVED,
      site: Site.UTARA,
      assigneeId: 'u1',
      assignee: { id: 'u1', username: 'admin', role: AUTH_ROLES.ADMIN },
      createdBy: 'picutara',
      solvedAt: null,
      createdAt: new Date('2026-12-19T10:00:00Z'),
      updatedAt: new Date('2026-12-19T10:00:00Z'),
    });

    const created = await service.create(
      {
        title: '  Kabel SDI putus  ',
        description: '  Perlu ganti kabel di panggung ',
        site: Site.UTARA,
        assigneeId: 'u1',
      },
      'picutara',
    );

    expect(created.code).toBe('TKT-12');
    expect(created.status).toBe(TicketStatus.UNSOLVED);
    expect(created.solvedAt).toBeNull();
  });

  it('sets solvedAt when status changes to SOLVED and throws on missing ticket', async () => {
    mockPrisma.ticket.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.update('missing', { status: TicketStatus.SOLVED }),
    ).rejects.toThrow(NotFoundException);

    mockPrisma.ticket.findUnique.mockResolvedValueOnce({
      id: 't1',
      status: TicketStatus.UNSOLVED,
    });
    mockPrisma.ticket.update.mockResolvedValue({
      id: 't1',
      number: 1,
      title: 'Test',
      description: '',
      status: TicketStatus.SOLVED,
      site: Site.BARAT,
      assigneeId: null,
      assignee: null,
      createdBy: 'admin',
      solvedAt: new Date('2026-12-19T11:00:00Z'),
      createdAt: new Date('2026-12-19T10:00:00Z'),
      updatedAt: new Date('2026-12-19T11:00:00Z'),
    });

    const updated = await service.update('t1', { status: TicketStatus.SOLVED });
    expect(updated.status).toBe(TicketStatus.SOLVED);
    expect(updated.solvedAt).toBeInstanceOf(Date);
  });
});
